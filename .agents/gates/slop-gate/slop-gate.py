#!/usr/bin/env python3
"""The Slop Gate: the architectural risk of the changes not yet on master.

Reads the project's agnec.yaml (validated against docs/agnec/standard.yaml), maps every
changed file to the components whose `code` or `docs` paths cover it, and grades the
change: High (a component added or removed), Medium (a component's definition or its set
of files changed, or a file added outside every component), Low (only existing files
modified). Markdown under .agents/iterations/ (the iteration records) is never graded,
only counted. See README.md next to this script for the rules and for what the executing
agent does with the numbers.

Python 3 standard library only. Paths are printed with forward slashes, as git prints
them, on every platform.

Exit codes: 0 Low, 10 Medium, 20 High, 2 usage error or an invalid agnec.yaml or
standard.yaml.
"""

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

AGNEC_FILE = 'agnec.yaml'
STANDARD_FILE = 'docs/agnec/standard.yaml'

EXIT_LOW, EXIT_MEDIUM, EXIT_HIGH, EXIT_INVALID = 0, 10, 20, 2
GRADES = ['Low', 'Medium', 'High']
EXIT_FOR = {'Low': EXIT_LOW, 'Medium': EXIT_MEDIUM, 'High': EXIT_HIGH}

ENTRY_KEYS = ('component_type', 'name', 'short_description', 'code', 'docs')
SCALAR_KEYS = ('component_type', 'name', 'short_description')
LIST_KEYS = ('code', 'docs')

# The one exclusion: the iteration records. The workflow adds one in every iteration, so
# grading them would make every iteration Medium for no architectural reason. Only
# Markdown under this directory (at any depth) is excluded, except a README.md: that is the
# folder's own definition, one of the main files, and stays graded. Any other file there is
# graded too.
EXCLUDED_DIR = '.agents/iterations/'
EXCLUDED_SUFFIX = '.md'
EXCLUDED_NOT = 'README.md'
EXCLUDED_LABEL = 'iteration records, never graded'


def excluded(path):
    """True for a file the gate never grades: Markdown under EXCLUDED_DIR, but no README.md."""
    return (path.startswith(EXCLUDED_DIR) and path.endswith(EXCLUDED_SUFFIX)
            and path.rsplit('/', 1)[-1] != EXCLUDED_NOT)


class GateError(Exception):
    """Anything that makes the gate unable to grade: exit code 2."""


# --- The strict YAML subset ------------------------------------------------------------
#
# agnec files use a small part of YAML: a top-level list of mappings, scalar values,
# `>-` folded blocks, lists of strings, and `#` comments. Anything else is rejected with
# its line number, so "strict YAML form" is enforced rather than hoped for.

KEY_RE = re.compile(r'^([A-Za-z_][A-Za-z0-9_]*):(?: (.*))?$')
FORBIDDEN_START = set('[]{}&*!|>%@`,')


def _strip_comment(text):
    """Removes a trailing ` # comment` from a plain value."""
    for i, ch in enumerate(text):
        if ch == '#' and (i == 0 or text[i - 1] in ' \t'):
            return text[:i].rstrip()
    return text.rstrip()


def _scalar(raw, where):
    """Parses one inline scalar of the subset; raises GateError outside it."""
    text = raw.strip()
    if not text:
        raise GateError(f'{where}: empty value')
    if text[0] == "'":
        end = 1
        out = []
        while end < len(text):
            if text[end] == "'":
                if end + 1 < len(text) and text[end + 1] == "'":
                    out.append("'")
                    end += 2
                    continue
                rest = _strip_comment(text[end + 1:])
                if rest:
                    raise GateError(f'{where}: text after a quoted value')
                return ''.join(out)
            out.append(text[end])
            end += 1
        raise GateError(f'{where}: unterminated quoted value')
    if text[0] == '"':
        end = text.find('"', 1)
        if end == -1:
            raise GateError(f'{where}: unterminated quoted value')
        body = text[1:end]
        if '\\' in body:
            raise GateError(f'{where}: escape sequences are outside the strict subset')
        if _strip_comment(text[end + 1:]):
            raise GateError(f'{where}: text after a quoted value')
        return body
    value = _strip_comment(text)
    if not value:
        raise GateError(f'{where}: empty value')
    if value[0] in FORBIDDEN_START:
        raise GateError(f'{where}: "{value[0]}" starts a construct outside the strict subset '
                        '(flow collections, anchors, aliases, tags and literal blocks are not allowed)')
    if value.startswith('- ') or value == '-':
        raise GateError(f'{where}: a nested list is outside the strict subset')
    if ': ' in value or value.endswith(':'):
        raise GateError(f'{where}: a nested mapping is outside the strict subset (quote the value)')
    if value.startswith('? '):
        raise GateError(f'{where}: complex keys are outside the strict subset')
    return value


def parse_strict_yaml(text, filename):
    """Parses the agnec subset. Returns a list of dicts; raises GateError with a line."""
    if text.startswith('\ufeff'):
        text = text[1:]
    lines = text.splitlines()
    items = []
    current = None
    i = 0

    def where(n):
        return f'{filename}:{n + 1}'

    def indent_of(line):
        return len(line) - len(line.lstrip(' '))

    def blank_or_comment(line):
        s = line.strip()
        return not s or s.startswith('#')

    def put(key, value, n):
        if key not in ENTRY_KEYS:
            raise GateError(f'{where(n)}: unknown key "{key}" (allowed: {", ".join(ENTRY_KEYS)})')
        if key in current:
            raise GateError(f'{where(n)}: duplicate key "{key}"')
        current[key] = value

    while i < len(lines):
        line = lines[i]
        if blank_or_comment(line):
            i += 1
            continue
        stripped = line.strip()
        if stripped in ('---', '...') or stripped.startswith('%'):
            raise GateError(f'{where(i)}: document markers and directives are outside the strict subset')
        if '\t' in line:
            raise GateError(f'{where(i)}: a tab character (indent with spaces only)')
        ind = indent_of(line)
        if ind == 0:
            if not line.startswith('- '):
                raise GateError(f'{where(i)}: the top level must be a list of mappings ("- key: value")')
            current = {}
            items.append(current)
            body = line[2:]
            key_indent = 2
        elif ind == 2 and current is not None:
            body = line[2:]
            key_indent = 2
        else:
            raise GateError(f'{where(i)}: unexpected indentation ({ind} spaces)')
        m = KEY_RE.match(body)
        if not m:
            raise GateError(f'{where(i)}: expected "key: value" in the strict subset')
        key, rest = m.group(1), m.group(2)
        rest_clean = _strip_comment(rest) if rest is not None else ''
        if rest_clean == '>-':
            block = []
            j = i + 1
            while j < len(lines):
                nxt = lines[j]
                if not nxt.strip():
                    block.append('')
                    j += 1
                    continue
                if indent_of(nxt) <= key_indent:
                    break
                if '\t' in nxt:
                    raise GateError(f'{where(j)}: a tab character (indent with spaces only)')
                block.append(nxt.strip())
                j += 1
            while block and block[-1] == '':
                block.pop()
            if not block:
                raise GateError(f'{where(i)}: empty folded block')
            paragraphs, para = [], []
            for b in block:
                if b == '':
                    if para:
                        paragraphs.append(' '.join(para))
                        para = []
                else:
                    para.append(b)
            if para:
                paragraphs.append(' '.join(para))
            put(key, '\n'.join(paragraphs), i)
            i = j
            continue
        if rest_clean.startswith(('>', '|')):
            raise GateError(f'{where(i)}: only ">-" folded blocks are in the strict subset')
        if rest_clean:
            put(key, _scalar(rest, where(i)), i)
            i += 1
            continue
        # A key with no inline value: a list of strings, indented two more spaces.
        values = []
        j = i + 1
        while j < len(lines):
            nxt = lines[j]
            if blank_or_comment(nxt):
                j += 1
                continue
            if '\t' in nxt:
                raise GateError(f'{where(j)}: a tab character (indent with spaces only)')
            nind = indent_of(nxt)
            if nind <= key_indent:
                break
            if nind != key_indent + 2 or not (nxt.strip().startswith('- ') or nxt.strip() == '-'):
                raise GateError(f'{where(j)}: expected a list item "- value" indented '
                                f'{key_indent + 2} spaces')
            values.append(_scalar(nxt.strip()[1:], where(j)))
            j += 1
        if not values:
            raise GateError(f'{where(i)}: "{key}" has no value and no list items')
        put(key, values, i)
        i = j
    return items


def validate_entries(items, filename, types=None):
    """Checks the entry shapes; with `types`, also every component_type and name rule."""
    for n, item in enumerate(items, 1):
        label = f'{filename}: entry {n}'
        for key in SCALAR_KEYS:
            if key in item and not isinstance(item[key], str):
                raise GateError(f'{label}: "{key}" must be a single value, not a list')
        for key in LIST_KEYS:
            if key in item and not isinstance(item[key], list):
                raise GateError(f'{label}: "{key}" must be a list of paths')
        for key in ('component_type', 'short_description', 'code'):
            if key not in item:
                raise GateError(f'{label}: missing "{key}"')
        if types is not None and item['component_type'] not in types:
            raise GateError(f'{label}: unknown component_type "{item["component_type"]}" '
                            f'(not in {STANDARD_FILE})')
        for p in item.get('code', []) + item.get('docs', []):
            if p.startswith('/') or '\\' in p or re.match(r'^[A-Za-z]:', p) or '..' in p.split('/'):
                raise GateError(f'{label}: path "{p}" must be relative to the repository root, '
                                'with forward slashes')
    if types is None:
        return
    counts = {}
    for item in items:
        counts[item['component_type']] = counts.get(item['component_type'], 0) + 1
    seen = set()
    for n, item in enumerate(items, 1):
        t = item['component_type']
        if counts[t] > 1 and not item.get('name'):
            raise GateError(f'{filename}: entry {n}: "{t}" appears {counts[t]} times, so "name" is required')
        key = component_key(item)
        if key in seen:
            raise GateError(f'{filename}: entry {n}: duplicate component {label_of(key)}')
        seen.add(key)


def component_key(item):
    return (item['component_type'], item.get('name') or '')


def label_of(key):
    t, name = key
    return f'{t} "{name}"' if name else t


def load_standard_types(text):
    items = parse_strict_yaml(text, STANDARD_FILE)
    validate_entries(items, STANDARD_FILE)
    return sorted({item['component_type'] for item in items})


def load_agnec(text, filename, types):
    items = parse_strict_yaml(text, filename)
    validate_entries(items, filename, types)
    return items


# --- Membership -----------------------------------------------------------------------

def _glob_regex(pattern):
    out = []
    i = 0
    while i < len(pattern):
        c = pattern[i]
        if pattern.startswith('**/', i):
            out.append('(?:.*/)?')
            i += 3
        elif pattern.startswith('**', i):
            out.append('.*')
            i += 2
        elif c == '*':
            out.append('[^/]*')
            i += 1
        elif c == '?':
            out.append('[^/]')
            i += 1
        else:
            out.append(re.escape(c))
            i += 1
    return re.compile('^' + ''.join(out) + '$')


def path_matcher(path, files):
    """A predicate for one `code`/`docs` path: a file, a directory or a glob."""
    if any(ch in path for ch in '*?'):
        rx = _glob_regex(path)
        return rx.match
    if path.endswith('/'):
        prefix = path
        return lambda f: f.startswith(prefix)
    prefix = path + '/'
    if any(f.startswith(prefix) for f in files):
        return lambda f: f == path or f.startswith(prefix)
    return lambda f: f == path


class Components:
    """The entries of one agnec.yaml, able to say which components own a file."""

    def __init__(self, items, files):
        self.items = items
        self.matchers = []
        for item in items:
            code = [(p, path_matcher(p, files)) for p in item.get('code', [])]
            docs = [(p, path_matcher(p, files)) for p in item.get('docs', [])]
            self.matchers.append((component_key(item), code, docs))

    def owners(self, path):
        """[(key, 'code'|'docs')] for every component covering `path`."""
        out = []
        for key, code, docs in self.matchers:
            if any(m(path) for _, m in docs):
                out.append((key, 'docs'))
            elif any(m(path) for _, m in code):
                out.append((key, 'code'))
        return out

    def stale_paths(self, files):
        out = []
        for key, code, docs in self.matchers:
            for p, m in code + docs:
                if not any(m(f) for f in files):
                    out.append({'component': label_of(key), 'path': p})
        return out


# --- Git ------------------------------------------------------------------------------

def git(args, cwd, env=None, check=True):
    full_env = dict(os.environ)
    if env:
        full_env.update(env)
    proc = subprocess.run(['git', '-c', 'core.quotepath=false'] + args, cwd=cwd, env=full_env,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if check and proc.returncode != 0:
        raise GateError(f'git {" ".join(args)} failed: {proc.stderr.decode("utf-8", "replace").strip()}')
    return proc.stdout.decode('utf-8', 'replace') if proc.returncode == 0 else None


def ref_exists(ref, cwd):
    return git(['rev-parse', '--verify', '--quiet', ref + '^{commit}'], cwd, check=False) is not None


def split_z(text):
    parts = text.split('\0')
    if parts and parts[-1] == '':
        parts.pop()
    return parts


def parse_name_status(text):
    """[(status, old, new)] from `git diff --name-status -z`."""
    parts = split_z(text)
    out = []
    i = 0
    while i < len(parts):
        status = parts[i]
        letter = status[:1]
        if letter in ('R', 'C'):
            out.append((letter, parts[i + 1], parts[i + 2]))
            i += 3
        else:
            out.append((letter, parts[i + 1], parts[i + 1]))
            i += 2
    return out


def parse_numstat(text):
    """{new_path: (added or None, deleted or None)} from `git diff --numstat -z`."""
    parts = split_z(text)
    out = {}
    i = 0
    while i < len(parts):
        fields = parts[i].split('\t')
        added, deleted = fields[0], fields[1]
        if len(fields) >= 3 and fields[2] != '':
            path = fields[2]
            i += 1
        else:
            path = parts[i + 2]
            i += 3
        out[path] = (None if added == '-' else int(added), None if deleted == '-' else int(deleted))
    return out


class Snapshot:
    """What the gate compares: the two file sets, the two agnec.yaml texts, the diff."""


def take_snapshot(root, base_ref, head_ref):
    if git(['rev-parse', '--is-inside-work-tree'], root, check=False) is None:
        raise GateError(f'{root} is not a git working tree')
    if base_ref is None:
        if ref_exists('origin/master', root):
            base_ref = 'origin/master'
        elif ref_exists('master', root):
            base_ref = 'master'
        else:
            raise GateError('no origin/master and no master: pass --base REF')
    elif not ref_exists(base_ref, root):
        raise GateError(f'--base {base_ref}: no such commit')
    head_commit = head_ref or 'HEAD'
    if not ref_exists(head_commit, root):
        raise GateError(f'{"--head " + head_ref if head_ref else "HEAD"}: no such commit')
    merge_base = git(['merge-base', base_ref, head_commit], root, check=False)
    if merge_base is None:
        raise GateError(f'{base_ref} and {head_commit} share no history')
    snap = Snapshot()
    snap.base_ref = base_ref
    snap.merge_base = merge_base.strip()
    snap.head_ref = head_ref
    snap.head_sha = git(['rev-parse', head_commit], root).strip()
    snap.base_files = sorted(split_z(git(['ls-tree', '-r', '--name-only', '-z', snap.merge_base], root)))
    base_agnec = git(['show', f'{snap.merge_base}:{AGNEC_FILE}'], root, check=False)
    snap.base_agnec = base_agnec
    diff_args = ['-M', '--no-ext-diff', '--no-textconv', '-z']
    if head_ref:
        rng = [snap.merge_base, snap.head_sha]
        snap.name_status = parse_name_status(git(['diff', '--name-status'] + diff_args + rng, root))
        snap.numstat = parse_numstat(git(['diff', '--numstat'] + diff_args + rng, root))
        snap.head_files = sorted(split_z(git(['ls-tree', '-r', '--name-only', '-z', snap.head_sha], root)))
        snap.head_agnec = git(['show', f'{snap.head_sha}:{AGNEC_FILE}'], root, check=False)
        snap.head_standard = git(['show', f'{snap.head_sha}:{STANDARD_FILE}'], root, check=False)
        return snap
    # The working tree: a throwaway copy of the index with every change and every
    # untracked, not-ignored file added, so one diff sees staged, unstaged and untracked
    # changes alike, renames included. The real index is never written.
    tmpdir = tempfile.mkdtemp(prefix='slop-gate-index-')
    try:
        real_index = os.path.join(root, git(['rev-parse', '--git-path', 'index'], root).strip())
        tmp_index = os.path.join(tmpdir, 'index')
        if os.path.exists(real_index):
            shutil.copyfile(real_index, tmp_index)
        env = {'GIT_INDEX_FILE': tmp_index}
        git(['add', '-A', '--', '.'], root, env=env)
        snap.name_status = parse_name_status(
            git(['diff', '--cached', '--name-status'] + diff_args + [snap.merge_base], root, env=env))
        snap.numstat = parse_numstat(
            git(['diff', '--cached', '--numstat'] + diff_args + [snap.merge_base], root, env=env))
        snap.head_files = sorted(split_z(git(['ls-files', '-z'], root, env=env)))
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)
    snap.head_agnec = read_file(os.path.join(root, AGNEC_FILE))
    snap.head_standard = read_file(os.path.join(root, STANDARD_FILE))
    return snap


def read_file(path):
    try:
        with open(path, 'rb') as fh:
            return fh.read().decode('utf-8')
    except FileNotFoundError:
        return None
    except UnicodeDecodeError as err:
        raise GateError(f'{path}: not UTF-8 ({err})')


# --- Grading --------------------------------------------------------------------------

def empty_side():
    return {'added': 0, 'deleted': 0, 'modified': 0, 'renamed': 0,
            'lines_added': 0, 'lines_deleted': 0, 'binary_files': 0}


def add_lines(side, lines):
    added, deleted = lines
    if added is None or deleted is None:
        side['binary_files'] += 1
    else:
        side['lines_added'] += added
        side['lines_deleted'] += deleted


def grade(snap):
    if snap.head_standard is None:
        raise GateError(f'no {STANDARD_FILE} at the head')
    types = load_standard_types(snap.head_standard)
    if snap.head_agnec is None:
        raise GateError(f'no {AGNEC_FILE} at the head')
    head_items = load_agnec(snap.head_agnec, AGNEC_FILE, types)
    notes = []
    base_items = []
    base_present = snap.base_agnec is not None
    if base_present:
        try:
            base_items = parse_strict_yaml(snap.base_agnec, f'{AGNEC_FILE} at base')
            validate_entries(base_items, f'{AGNEC_FILE} at base')
        except GateError as err:
            notes.append(f'the base {AGNEC_FILE} does not parse ({err}): treated as absent, '
                         'so every component is new')
            base_items = []
            base_present = False
    else:
        notes.append(f'no {AGNEC_FILE} at the base: every component is new')

    head_comp = Components(head_items, snap.head_files)
    base_comp = Components(base_items, snap.base_files)
    base_by_key = {component_key(i): i for i in base_items}
    head_by_key = {component_key(i): i for i in head_items}
    base_types = {i['component_type'] for i in base_items}

    findings = []

    def find(level, text):
        findings.append({'grade': level, 'finding': text})

    entries_added = []
    for key in head_by_key:
        if key not in base_by_key:
            present = key[0] in base_types
            entries_added.append({'component': label_of(key), 'component_type': key[0],
                                  'name': key[1], 'type_already_present': present})
            find('High', f'component added: {label_of(key)}'
                 + (f' (component_type "{key[0]}" is already present at the base)' if present else ''))
    entries_removed = []
    for key in base_by_key:
        if key not in head_by_key:
            entries_removed.append({'component': label_of(key), 'component_type': key[0], 'name': key[1]})
            find('High', f'component removed: {label_of(key)}')
    entries_changed = []
    for key, item in head_by_key.items():
        if key in base_by_key:
            old = base_by_key[key]
            fields = [f for f in ('short_description', 'code', 'docs') if old.get(f) != item.get(f)]
            if fields:
                entries_changed.append({'component': label_of(key), 'fields': fields})
                find('Medium', f'component definition changed: {label_of(key)} ({", ".join(fields)})')

    stats = {}

    def side_of(key, kind):
        comp = stats.setdefault(key, {'code': empty_side(), 'docs': empty_side()})
        return comp[kind]

    def owners_of(path, deleted):
        owners = head_comp.owners(path)
        if not owners and deleted:
            owners = base_comp.owners(path)
        return owners

    unowned = []
    changed_files = []
    excluded_files = []
    totals = {'files': 0, 'owned': 0, 'unowned': 0, 'excluded': 0}
    for status, old, new in snap.name_status:
        lines = snap.numstat.get(new, (0, 0))
        lines_text = 'binary' if lines[0] is None else f'+{lines[0]} -{lines[1]}'
        path_text = f'{old} -> {new}' if status == 'R' else new
        if excluded(new) and excluded(old):
            # Both sides excluded; a rename across the boundary is graded as usual.
            totals['excluded'] += 1
            excluded_files.append({'status': status, 'path': path_text, 'lines': lines_text})
            continue
        totals['files'] += 1
        if status == 'R':
            old_owners = dict(owners_of(old, True))
            new_owners = dict(owners_of(new, False))
            owner_list = sorted(set(old_owners) | set(new_owners))
        else:
            owner_list_pairs = owners_of(new, status == 'D')
            owner_list = [k for k, _ in owner_list_pairs]
        changed_files.append({'status': status, 'path': path_text,
                              'lines': lines_text, 'components': [label_of(k) for k in owner_list]})
        if new == AGNEC_FILE and status != 'R':
            continue
        if not owner_list:
            totals['unowned'] += 1
            unowned.append({'status': status, 'path': path_text, 'lines': lines_text})
            if status in ('A', 'C'):
                find('Medium', f'file added outside every component: {new}')
            continue
        totals['owned'] += 1
        if status == 'R':
            for key in owner_list:
                if key in old_owners and key in new_owners:
                    side = side_of(key, new_owners[key])
                    side['renamed'] += 1
                    add_lines(side, lines)
                    find('Medium', f'file renamed inside {label_of(key)}: {old} -> {new}')
                elif key in new_owners:
                    side = side_of(key, new_owners[key])
                    side['added'] += 1
                    add_lines(side, lines)
                    find('Medium', f'file moved into {label_of(key)}: {old} -> {new}')
                else:
                    side = side_of(key, old_owners[key])
                    side['deleted'] += 1
                    add_lines(side, lines)
                    find('Medium', f'file moved out of {label_of(key)}: {old} -> {new}')
            continue
        for key, kind in owner_list_pairs:
            side = side_of(key, kind)
            add_lines(side, lines)
            if status in ('A', 'C'):
                side['added'] += 1
                find('Medium', f'file added to {label_of(key)}: {new}')
            elif status == 'D':
                side['deleted'] += 1
                find('Medium', f'file deleted from {label_of(key)}: {new}')
            else:
                side['modified'] += 1
                find('Low', f'existing file modified in {label_of(key)}: {new}')

    overlaps = []
    for f in snap.head_files:
        # Only code counts: one design doc describing two components is normal, one
        # source file implementing two is a fact worth knowing.
        owners = [k for k, kind in head_comp.owners(f) if kind == 'code']
        if len(owners) > 1:
            overlaps.append({'path': f, 'components': [label_of(k) for k in owners]})
    stale = head_comp.stale_paths(snap.head_files)

    level = 'Low'
    for f in findings:
        if GRADES.index(f['grade']) > GRADES.index(level):
            level = f['grade']
    if not snap.name_status:
        notes.append('no changes between the base and the head')

    components = []
    for item in head_items + [i for i in base_items if component_key(i) not in head_by_key]:
        key = component_key(item)
        if key in stats:
            components.append({'component': label_of(key), **stats[key]})

    return {
        'base': {'ref': snap.base_ref, 'merge_base': snap.merge_base,
                 'agnec_yaml': 'present' if base_present else 'absent',
                 'entries': len(base_items)},
        'head': {'ref': snap.head_ref or 'working tree', 'commit': snap.head_sha,
                 'entries': len(head_items), 'files': len(snap.head_files)},
        'grade': level,
        'exit_code': EXIT_FOR[level],
        'findings': [f for f in findings if f['grade'] == level] if level != 'Low' else findings,
        'all_findings': findings,
        'notes': notes,
        'entries': {'added': entries_added, 'removed': entries_removed, 'changed': entries_changed},
        'components': components,
        'unowned': unowned,
        'excluded': excluded_files,
        'changed_files': changed_files,
        'overlaps': overlaps,
        'stale_paths': stale,
        'totals': totals,
    }


def coverage(snap):
    if snap.head_standard is None:
        raise GateError(f'no {STANDARD_FILE} at the head')
    types = load_standard_types(snap.head_standard)
    if snap.head_agnec is None:
        raise GateError(f'no {AGNEC_FILE} at the head')
    items = load_agnec(snap.head_agnec, AGNEC_FILE, types)
    comp = Components(items, snap.head_files)
    graded = [f for f in snap.head_files if f != AGNEC_FILE and not excluded(f)]
    unowned = [f for f in graded if not comp.owners(f)]
    return {'head': snap.head_ref or 'working tree', 'files': len(graded),
            'owned': len(graded) - len(unowned), 'unowned': unowned,
            'excluded': [f for f in snap.head_files if excluded(f)],
            'stale_paths': comp.stale_paths(snap.head_files)}


# --- Output ---------------------------------------------------------------------------

def side_text(side):
    lines = f'+{side["lines_added"]} -{side["lines_deleted"]}'
    if side['binary_files']:
        lines += f', {side["binary_files"]} binary'
    return (f'{side["added"]} added, {side["deleted"]} deleted, {side["modified"]} modified, '
            f'{side["renamed"]} renamed; lines {lines}')


def print_report(r):
    out = []
    w = out.append
    w('Slop Gate: the architectural risk of the unmerged changes')
    w(f'Base: {r["base"]["ref"]} (merge-base {r["base"]["merge_base"][:12]}), '
      f'agnec.yaml {r["base"]["agnec_yaml"]}, {r["base"]["entries"]} entries')
    head = r['head']
    if head['ref'] == 'working tree':
        w(f'Head: working tree (HEAD {head["commit"][:12]} plus staged, unstaged and untracked files), '
          f'{head["entries"]} entries')
    else:
        w(f'Head: {head["ref"]} ({head["commit"][:12]}), {head["entries"]} entries')
    w('')
    w(f'GRADE: {r["grade"].upper()} (exit {r["exit_code"]})')
    for n in r['notes']:
        w(f'Note: {n}')
    if r['grade'] != 'Low':
        w('Set by:')
        for f in r['findings']:
            w(f'  {f["grade"].upper():6} {f["finding"]}')
    w('')
    e = r['entries']
    w(f'Entries: {len(e["added"])} added, {len(e["removed"])} removed, {len(e["changed"])} changed')
    for a in e['added']:
        flag = '  [TYPE ALREADY PRESENT AT BASE]' if a['type_already_present'] else ''
        w(f'  + {a["component"]}{flag}')
    for a in e['removed']:
        w(f'  - {a["component"]}')
    for a in e['changed']:
        w(f'  ~ {a["component"]}: {", ".join(a["fields"])}')
    w('')
    w(f'Components touched: {len(r["components"])}')
    for c in r['components']:
        w(f'  {c["component"]}')
        for kind in ('code', 'docs'):
            side = c[kind]
            if any(side[k] for k in ('added', 'deleted', 'modified', 'renamed')):
                w(f'    {kind}: {side_text(side)}')
    w('')
    w(f'Unowned files: {len(r["unowned"])}')
    for u in r['unowned']:
        w(f'  {u["status"]} {u["path"]}  {u["lines"]}')
    w('')
    t = r['totals']
    w(f'Files changed: {t["files"]} ({t["owned"]} owned, {t["unowned"]} unowned'
      + (', agnec.yaml itself' if any(c['path'] == AGNEC_FILE for c in r['changed_files']) else '') + ')')
    w(f'Excluded ({EXCLUDED_LABEL}): {t["excluded"]}')
    w(f'Overlaps (head files that are code of more than one component): {len(r["overlaps"])}')
    for o in r['overlaps']:
        w(f'  {o["path"]}: {"; ".join(o["components"])}')
    w(f'Stale paths (match no file at the head): {len(r["stale_paths"])}')
    for s in r['stale_paths']:
        w(f'  {s["component"]}: {s["path"]}')
    print('\n'.join(out))


def print_coverage(c):
    pct = 100.0 * c['owned'] / c['files'] if c['files'] else 100.0
    print(f'Coverage ({c["head"]}): {c["owned"]} of {c["files"]} files owned ({pct:.1f}%), '
          f'{len(c["unowned"])} unowned ({AGNEC_FILE} itself not counted)')
    for f in c['unowned']:
        print(f'  {f}')
    print(f'Excluded ({EXCLUDED_LABEL}): {len(c["excluded"])}')
    print(f'Stale paths: {len(c["stale_paths"])}')
    for s in c['stale_paths']:
        print(f'  {s["component"]}: {s["path"]}')


# --- Main -----------------------------------------------------------------------------

def find_root(cwd):
    top = git(['rev-parse', '--show-toplevel'], cwd, check=False)
    if top is None:
        raise GateError(f'{cwd} is not inside a git repository')
    return top.strip()


def main(argv=None):
    parser = argparse.ArgumentParser(
        prog='slop-gate.py',
        description='Grades the architectural risk of the changes not yet on master, '
                    'from agnec.yaml. Exit 0 Low, 10 Medium, 20 High, 2 invalid.')
    parser.add_argument('--base', help='compare against this ref (default: origin/master, else master)')
    parser.add_argument('--head', help='compare this commit and ignore the working tree')
    parser.add_argument('--json', action='store_true', help='print the facts as one JSON object')
    parser.add_argument('--coverage', action='store_true',
                        help='list every file at the head that no component covers')
    parser.add_argument('--self-test', action='store_true', help='run the built-in tests')
    parser.add_argument('-C', dest='directory', default='.', help='run as if started in this directory')
    try:
        args = parser.parse_args(argv)
    except SystemExit as err:
        return EXIT_INVALID if err.code else 0
    try:
        # A Windows console may not be UTF-8; a path it cannot show must not crash the gate.
        sys.stdout.reconfigure(errors='replace')
    except (AttributeError, ValueError):
        pass
    if args.self_test:
        return self_test()
    try:
        root = find_root(os.path.abspath(args.directory))
        snap = take_snapshot(root, args.base, args.head)
        if args.coverage:
            result = coverage(snap)
            if args.json:
                print(json.dumps(result, indent=2))
            else:
                print_coverage(result)
            return 0
        result = grade(snap)
    except GateError as err:
        if args.json:
            print(json.dumps({'error': str(err), 'exit_code': EXIT_INVALID}, indent=2))
        else:
            print(f'slop-gate: INVALID: {err}', file=sys.stderr)
        return EXIT_INVALID
    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print_report(result)
    return result['exit_code']


# --- Self-test ------------------------------------------------------------------------

TEST_STANDARD = """# A two-type standard for the self-test.
- component_type: Domain Logic
  short_description: >-
    Rules.
  code:
    - paths_to_code
- component_type: User Interface
  short_description: >-
    Screens.
  code:
    - paths_to_code
- component_type: File Storage
  name: Static Files
  short_description: >-
    Files.
  code:
    - paths_to_code
"""

TEST_AGNEC = """# The self-test's architecture.
- component_type: Domain Logic
  short_description: >-
    The rules.
  code:
    - core/
  docs:
    - docs/core.md

- component_type: User Interface
  name: Pages
  short_description: >-
    The pages.
  code:
    - ui/*.js
"""


def self_test():
    script = os.path.abspath(__file__)
    failures = []
    count = 0
    workroot = tempfile.mkdtemp(prefix='slop-gate-selftest-')
    home = os.path.join(workroot, 'home')
    os.makedirs(home)
    env = {'HOME': home, 'USERPROFILE': home, 'GIT_CONFIG_NOSYSTEM': '1',
           'GIT_CONFIG_GLOBAL': os.path.join(home, '.gitconfig'),
           'GIT_AUTHOR_NAME': 'Slop Gate', 'GIT_AUTHOR_EMAIL': 'gate@example.invalid',
           'GIT_COMMITTER_NAME': 'Slop Gate', 'GIT_COMMITTER_EMAIL': 'gate@example.invalid'}
    with open(env['GIT_CONFIG_GLOBAL'], 'w') as fh:
        fh.write('[core]\n\tautocrlf = false\n[commit]\n\tgpgsign = false\n')

    def sh(repo, *args):
        return git(list(args), repo, env=env)

    def write(repo, path, text):
        full = os.path.join(repo, *path.split('/'))
        os.makedirs(os.path.dirname(full), exist_ok=True)
        with open(full, 'wb') as fh:
            fh.write(text if isinstance(text, bytes) else text.encode('utf-8'))

    def make_repo(name, agnec=TEST_AGNEC):
        repo = os.path.join(workroot, name)
        os.makedirs(repo)
        sh(repo, 'init', '-q')
        sh(repo, 'symbolic-ref', 'HEAD', 'refs/heads/master')
        write(repo, STANDARD_FILE, TEST_STANDARD)
        if agnec is not None:
            write(repo, AGNEC_FILE, agnec)
        write(repo, 'core/rules.js', 'export const a = 1;\n')
        write(repo, 'core/more.js', 'one\ntwo\nthree\n')
        write(repo, 'docs/core.md', '# Core\n')
        write(repo, 'ui/page.js', 'page\n')
        write(repo, 'core/image.bin', b'\x00\x01\x02\x03')
        write(repo, '.gitignore', 'ignored/\n')
        write(repo, 'README.md', 'readme\n')
        sh(repo, 'add', '-A')
        sh(repo, 'commit', '-q', '-m', 'base')
        # What "pushed" means in the self-test: the base commit is origin/master.
        sh(repo, 'update-ref', 'refs/remotes/origin/master', 'HEAD')
        return repo

    def commit(repo, msg='change'):
        sh(repo, 'add', '-A')
        sh(repo, 'commit', '-q', '-m', msg)

    def run(repo, *extra):
        full_env = dict(os.environ)
        full_env.update(env)
        proc = subprocess.run([sys.executable, script, '--json'] + list(extra), cwd=repo, env=full_env,
                              stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        try:
            data = json.loads(proc.stdout.decode('utf-8'))
        except ValueError:
            data = {'raw': proc.stdout.decode('utf-8', 'replace'), 'stderr': proc.stderr.decode('utf-8', 'replace')}
        return proc.returncode, data

    def case(name, fn):
        nonlocal count
        count += 1
        try:
            fn()
            print(f'  ok    {name}')
        except AssertionError as err:
            failures.append(name)
            print(f'  FAIL  {name}: {err}')
        except Exception as err:  # noqa: BLE001 - a crashing case is a failing case
            failures.append(name)
            print(f'  FAIL  {name}: {type(err).__name__}: {err}')

    def expect(cond, msg):
        if not cond:
            raise AssertionError(msg)

    def comp(data, label):
        for c in data.get('components', []):
            if c['component'] == label:
                return c
        raise AssertionError(f'no component {label} in {[c["component"] for c in data.get("components", [])]}')

    def t_low():
        repo = make_repo('low')
        write(repo, 'core/rules.js', 'export const a = 2;\nexport const b = 3;\n')
        code, data = run(repo)
        expect(code == 0, f'exit {code}, wanted 0: {data}')
        expect(data['grade'] == 'Low', data.get('grade'))
        side = comp(data, 'Domain Logic')['code']
        expect(side['modified'] == 1 and side['lines_added'] == 2 and side['lines_deleted'] == 1, side)

    def t_no_change():
        repo = make_repo('nochange')
        code, data = run(repo)
        expect(code == 0 and data['totals']['files'] == 0, (code, data.get('totals')))

    def t_medium_add_committed():
        repo = make_repo('addfile')
        write(repo, 'core/new.js', 'a\nb\n')
        commit(repo)
        code, data = run(repo)
        expect(code == 10, f'exit {code}, wanted 10')
        side = comp(data, 'Domain Logic')['code']
        expect(side['added'] == 1 and side['lines_added'] == 2, side)

    def t_untracked():
        repo = make_repo('untracked')
        write(repo, 'core/untracked.js', 'x\ny\nz\n')
        write(repo, 'ignored/junk.js', 'junk\n')
        code, data = run(repo)
        expect(code == 10, f'exit {code}, wanted 10')
        side = comp(data, 'Domain Logic')['code']
        expect(side['added'] == 1 and side['lines_added'] == 3, side)
        expect(data['totals']['files'] == 1, f'ignored file counted: {data["changed_files"]}')

    def t_medium_paths():
        repo = make_repo('paths')
        write(repo, AGNEC_FILE, TEST_AGNEC.replace('    - ui/*.js\n', '    - ui/*.js\n    - README.md\n'))
        code, data = run(repo)
        expect(code == 10, f'exit {code}, wanted 10')
        ch = data['entries']['changed']
        expect(len(ch) == 1 and ch[0]['fields'] == ['code'], ch)

    def t_medium_unowned():
        repo = make_repo('unowned')
        write(repo, 'tools/thing.sh', 'echo\n')
        code, data = run(repo)
        expect(code == 10, f'exit {code}, wanted 10')
        expect([u['path'] for u in data['unowned']] == ['tools/thing.sh'], data['unowned'])

    def t_unowned_modified_low():
        repo = make_repo('unownedmod')
        write(repo, 'README.md', 'readme\nmore\n')
        code, data = run(repo)
        expect(code == 0, f'exit {code}, wanted 0')
        expect(len(data['unowned']) == 1 and data['unowned'][0]['lines'] == '+1 -0', data['unowned'])

    def t_record_alone_low():
        repo = make_repo('record')
        write(repo, '.agents/iterations/01-first.md', '# First\n')
        commit(repo)
        write(repo, '.agents/iterations/02-next.md', '# Next\n\nplan\n')
        write(repo, '.agents/iterations/01-first.md', '# First\n\ndone\n')
        code, data = run(repo)
        expect(code == 0 and data['grade'] == 'Low', f'exit {code}, grade {data.get("grade")}, wanted Low')
        expect(sorted(x['path'] for x in data['excluded'])
               == ['.agents/iterations/01-first.md', '.agents/iterations/02-next.md'], data['excluded'])
        expect(data['unowned'] == [] and data['all_findings'] == [] and data['changed_files'] == [], data)
        expect(data['totals']['files'] == 0 and data['totals']['excluded'] == 2, data['totals'])
        proc = subprocess.run([sys.executable, script], cwd=repo, env={**os.environ, **env},
                              stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        text = proc.stdout.decode('utf-8')
        expect(proc.returncode == 0 and 'GRADE: LOW' in text, text)
        expect(f'Excluded ({EXCLUDED_LABEL}): 2' in text and '02-next.md' not in text, text)

    def t_record_readme_graded():
        repo = make_repo('recordreadme')
        write(repo, '.agents/iterations/README.md', 'records\n')
        commit(repo)
        sh(repo, 'update-ref', 'refs/remotes/origin/master', 'HEAD')
        write(repo, '.agents/iterations/README.md', 'records\nmore\n')
        code, data = run(repo)
        expect(code == 0 and data['excluded'] == [], data)
        expect([u['path'] for u in data['unowned']] == ['.agents/iterations/README.md'], data['unowned'])
        repo = make_repo('recordreadmeadd')
        write(repo, '.agents/iterations/sub/README.md', 'records\n')
        code, data = run(repo)
        expect(code == 10 and data['grade'] == 'Medium' and data['excluded'] == [], data)

    def t_record_with_medium():
        repo = make_repo('recordmedium')
        write(repo, '.agents/iterations/02-next.md', '# Next\n')
        write(repo, 'tools/thing.sh', 'echo\n')
        code, data = run(repo)
        expect(code == 10 and data['grade'] == 'Medium', f'exit {code}, wanted 10')
        expect([f['finding'] for f in data['findings']]
               == ['file added outside every component: tools/thing.sh'], data['findings'])
        expect([x['path'] for x in data['excluded']] == ['.agents/iterations/02-next.md'], data['excluded'])

    def t_record_dir_non_md():
        repo = make_repo('recordnonmd')
        write(repo, '.agents/iterations/run.sh', 'echo\n')
        write(repo, '.agents/iterations/notes.md.bak', 'old\n')
        code, data = run(repo)
        expect(code == 10 and data['grade'] == 'Medium', f'exit {code}, wanted 10')
        expect(sorted(u['path'] for u in data['unowned'])
               == ['.agents/iterations/notes.md.bak', '.agents/iterations/run.sh'], data['unowned'])
        expect(data['excluded'] == [], data['excluded'])

    def t_record_moved_out():
        repo = make_repo('recordout')
        write(repo, '.agents/iterations/02-next.md', '# Next\n\nsome text that stays\n')
        commit(repo)
        sh(repo, 'update-ref', 'refs/remotes/origin/master', 'HEAD')
        os.makedirs(os.path.join(repo, 'tools'))
        os.rename(os.path.join(repo, '.agents', 'iterations', '02-next.md'),
                  os.path.join(repo, 'tools', 'next.md'))
        code, data = run(repo)
        expect(data['excluded'] == [] and len(data['changed_files']) == 1, data)
        expect(data['changed_files'][0]['status'] == 'R', data['changed_files'])

    def t_coverage_excludes_records():
        repo = make_repo('coveragerecord')
        write(repo, '.agents/iterations/01-first.md', '# First\n')
        write(repo, '.agents/iterations/tool.py', 'pass\n')
        code, data = run(repo, '--coverage')
        expect(data['excluded'] == ['.agents/iterations/01-first.md'], data['excluded'])
        expect('.agents/iterations/tool.py' in data['unowned']
               and '.agents/iterations/01-first.md' not in data['unowned'], data['unowned'])
        expect(data['files'] == 9, data)

    def t_high_add():
        repo = make_repo('highadd')
        write(repo, AGNEC_FILE, TEST_AGNEC + '\n- component_type: File Storage\n  name: Static Files\n'
              '  short_description: >-\n    Files.\n  code:\n    - README.md\n')
        code, data = run(repo)
        expect(code == 20, f'exit {code}, wanted 20')
        added = data['entries']['added']
        expect(len(added) == 1 and not added[0]['type_already_present'], added)

    def t_high_remove():
        repo = make_repo('highremove')
        write(repo, AGNEC_FILE, TEST_AGNEC.split('\n- component_type: User Interface')[0])
        code, data = run(repo)
        expect(code == 20, f'exit {code}, wanted 20')
        expect([r['component'] for r in data['entries']['removed']] == ['User Interface "Pages"'],
               data['entries']['removed'])

    def t_high_type_present():
        repo = make_repo('typepresent')
        write(repo, AGNEC_FILE, TEST_AGNEC + '\n- component_type: User Interface\n  name: Second\n'
              '  short_description: >-\n    Another one.\n  code:\n    - README.md\n')
        code, data = run(repo)
        expect(code == 20, f'exit {code}, wanted 20')
        added = data['entries']['added']
        expect(len(added) == 1 and added[0]['type_already_present'], added)

    def t_no_base_agnec():
        repo = make_repo('nobase', agnec=None)
        write(repo, AGNEC_FILE, TEST_AGNEC)
        code, data = run(repo)
        expect(code == 20, f'exit {code}, wanted 20')
        expect(data['base']['agnec_yaml'] == 'absent' and len(data['entries']['added']) == 2, data['entries'])
        expect(any('no agnec.yaml at the base' in n for n in data['notes']), data['notes'])

    def invalid(name, text, needle):
        def t():
            repo = make_repo(name)
            write(repo, AGNEC_FILE, text)
            code, data = run(repo)
            expect(code == 2, f'exit {code}, wanted 2: {data}')
            expect(needle in data.get('error', ''), f'"{needle}" not in {data.get("error")}')
        return t

    def t_head_ignores_tree():
        repo = make_repo('head')
        write(repo, 'core/rules.js', 'changed\n')
        commit(repo)
        write(repo, 'core/brand-new.js', 'new\n')
        code, data = run(repo, '--head', 'HEAD')
        expect(code == 0, f'--head: exit {code}, wanted 0')
        expect(data['head']['ref'] == 'HEAD' and data['totals']['files'] == 1, data['totals'])
        code, data = run(repo)
        expect(code == 10, f'working tree: exit {code}, wanted 10')

    def t_rename():
        repo = make_repo('rename')
        os.rename(os.path.join(repo, 'core', 'more.js'), os.path.join(repo, 'core', 'renamed.js'))
        code, data = run(repo)
        expect(code == 10, f'exit {code}, wanted 10')
        side = comp(data, 'Domain Logic')['code']
        expect(side['renamed'] == 1 and side['added'] == 0 and side['deleted'] == 0, side)

    def t_binary():
        repo = make_repo('binary')
        write(repo, 'core/image.bin', b'\x00\x09\x08\x07\x06')
        code, data = run(repo)
        expect(code == 0, f'exit {code}, wanted 0')
        side = comp(data, 'Domain Logic')['code']
        expect(side['binary_files'] == 1 and side['modified'] == 1, side)
        expect(data['changed_files'][0]['lines'] == 'binary', data['changed_files'])

    def t_delete():
        repo = make_repo('delete')
        os.remove(os.path.join(repo, 'ui', 'page.js'))
        write(repo, 'ui/other.js', 'something entirely different\nwith more lines\nthan before\n')
        code, data = run(repo)
        expect(code == 10, f'exit {code}, wanted 10')
        side = comp(data, 'User Interface "Pages"')['code']
        expect(side['deleted'] == 1 and side['added'] == 1, side)

    def t_origin_preferred():
        repo = make_repo('origin')
        first = sh(repo, 'rev-parse', 'HEAD').strip()
        write(repo, 'core/new.js', 'new\n')
        commit(repo)
        sh(repo, 'update-ref', 'refs/remotes/origin/master', first)
        code, data = run(repo)
        expect(data['base']['ref'] == 'origin/master' and code == 10, (code, data.get('base')))
        sh(repo, 'update-ref', 'refs/remotes/origin/master', sh(repo, 'rev-parse', 'HEAD').strip())
        code, data = run(repo)
        expect(code == 0 and data['totals']['files'] == 0, (code, data.get('totals')))
        code, data = run(repo, '--base', first)
        expect(code == 10, f'--base: exit {code}, wanted 10')

    def t_coverage():
        repo = make_repo('coverage')
        write(repo, 'docs/core.md', '# Core\n\nmore\n')
        code, data = run(repo, '--coverage')
        expect(code == 0, f'exit {code}')
        expect(data['unowned'] == ['.gitignore', 'README.md', STANDARD_FILE], data['unowned'])
        expect(data['owned'] == 5 and data['files'] == 8, data)
        side_code, side = run(repo)
        expect(comp(side, 'Domain Logic')['docs']['modified'] == 1, side)

    def t_stale():
        repo = make_repo('stale')
        write(repo, AGNEC_FILE, TEST_AGNEC.replace('    - ui/*.js\n', '    - ui/*.js\n    - gone/\n'))
        code, data = run(repo)
        expect([s['path'] for s in data['stale_paths']] == ['gone/'], data['stale_paths'])

    def t_bad_base():
        repo = make_repo('badbase')
        code, data = run(repo, '--base', 'no-such-ref')
        expect(code == 2, f'exit {code}, wanted 2')

    print('slop-gate self-test')
    case('Low: an existing file modified', t_low)
    case('Low: no changes at all', t_no_change)
    case('Low: an unowned existing file modified, listed with its lines', t_unowned_modified_low)
    case('Medium: a committed file added to a component', t_medium_add_committed)
    case('Medium: an untracked file counted, an ignored one not', t_untracked)
    case('Medium: an entry\'s code paths changed', t_medium_paths)
    case('Medium: an unowned file added', t_medium_unowned)
    case('Medium: a rename inside a component', t_rename)
    case('Medium: a file deleted and another added in one component', t_delete)
    case('Low: only iteration records added and modified, counted as excluded', t_record_alone_low)
    case('the iterations README.md is graded: Low modified, Medium added', t_record_readme_graded)
    case('Medium: an iteration record plus an unowned file added', t_record_with_medium)
    case('Medium: a non-Markdown file added under .agents/iterations/', t_record_dir_non_md)
    case('an iteration record renamed out of the folder is graded', t_record_moved_out)
    case('--coverage leaves the iteration records out', t_coverage_excludes_records)
    case('High: an entry added', t_high_add)
    case('High: an entry removed', t_high_remove)
    case('High: an entry added whose type is already present, flagged', t_high_type_present)
    case('High: no agnec.yaml at the base', t_no_base_agnec)
    case('Low: a binary file modified, lines shown as binary', t_binary)
    case('--head compares commits and ignores the working tree', t_head_ignores_tree)
    case('base: origin/master preferred, --base overrides', t_origin_preferred)
    case('--coverage lists the unowned files', t_coverage)
    case('a stale path is reported', t_stale)
    case('2: an unknown --base', t_bad_base)
    case('2: an unknown component_type', invalid('badtype', TEST_AGNEC.replace('Domain Logic', 'Magic Box'),
                                                  'unknown component_type'))
    case('2: a flow list (non-strict construct)', invalid('flow', TEST_AGNEC.replace(
        '  code:\n    - core/\n', '  code: [core/]\n'), 'outside the strict subset'))
    case('2: a literal block (non-strict construct)', invalid('literal', TEST_AGNEC.replace(
        '>-\n    The rules.', '|\n    The rules.'), 'only ">-"'))
    case('2: a duplicate key', invalid('dupkey', TEST_AGNEC.replace(
        '  code:\n    - core/\n', '  code:\n    - core/\n  code:\n    - more/\n'), 'duplicate key'))
    case('2: a missing name on a repeated type', invalid('noname', TEST_AGNEC + '\n- component_type: Domain Logic\n'
                                                         '  short_description: >-\n    Twice.\n  code:\n    - README.md\n',
                                                         '"name" is required'))
    case('2: a duplicate component', invalid('dupcomp', TEST_AGNEC + '\n- component_type: User Interface\n'
                                             '  name: Pages\n  short_description: >-\n    Again.\n'
                                             '  code:\n    - README.md\n', 'duplicate component'))
    case('2: an unknown key', invalid('unknownkey', TEST_AGNEC.replace('  docs:\n', '  owner: me\n  docs:\n'),
                                      'unknown key'))
    case('2: a tab', invalid('tab', TEST_AGNEC.replace('    - core/', '\t- core/'), 'tab'))
    case('2: a missing code list', invalid('nocode', TEST_AGNEC.replace('  code:\n    - ui/*.js\n', ''),
                                           'missing "code"'))
    case('2: an anchor', invalid('anchor', TEST_AGNEC.replace('    - core/', '    - &a core/'),
                                 'outside the strict subset'))
    shutil.rmtree(workroot, ignore_errors=True)
    print(f'{count - len(failures)} of {count} cases passed')
    return 1 if failures else 0


if __name__ == '__main__':
    sys.exit(main())
