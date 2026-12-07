import { afterEach, describe, expect, it, vi } from 'vitest';
import { goBack, navigate, parseHash, paths } from './router';

describe('parseHash', () => {
  it('reads the tab routes', () => {
    expect(parseHash('')).toEqual({ name: 'home' });
    expect(parseHash('#')).toEqual({ name: 'home' });
    expect(parseHash('#/')).toEqual({ name: 'home' });
    expect(parseHash('#/timeline')).toEqual({ name: 'timeline' });
    expect(parseHash('#/insights')).toEqual({ name: 'insights' });
    expect(parseHash('#/settings')).toEqual({ name: 'settings' });
  });

  it('reads an entry, its editor, and the new-entry form', () => {
    expect(parseHash('#/entry/abc')).toEqual({ name: 'detail', id: 'abc' });
    expect(parseHash('#/entry/abc/edit')).toEqual({ name: 'edit', id: 'abc' });
    expect(parseHash('#/entry/new')).toEqual({ name: 'new' });
  });

  it('carries a preset mood and time into the new-entry form, ignoring junk', () => {
    expect(parseHash('#/entry/new?mood=playful')).toEqual({ name: 'new', mood: 'playful' });
    expect(parseHash('#/entry/new?mood=sad')).toEqual({ name: 'new' });
    const at = '2026-12-05T22:00:00.000Z';
    expect(parseHash(`#/entry/new?mood=cozy&at=${encodeURIComponent(at)}`)).toEqual({ name: 'new', mood: 'cozy', at });
    expect(parseHash('#/entry/new?at=yesterday')).toEqual({ name: 'new' });
  });

  it('decodes ids, and survives a malformed escape', () => {
    expect(parseHash('#/entry/a%20b')).toEqual({ name: 'detail', id: 'a b' });
    expect(parseHash('#/entry/100%')).toEqual({ name: 'detail', id: '100%' });
  });

  it('says not-found for anything else', () => {
    for (const hash of ['#/nope', '#/timeline/extra', '#/entry', '#/entry/abc/delete', '#/entry/new/edit/more']) {
      expect(parseHash(hash), hash).toEqual({ name: 'not-found' });
    }
  });
});

describe('paths', () => {
  it('builds hashes that parse back to the same route', () => {
    expect(parseHash(paths.home)).toEqual({ name: 'home' });
    expect(parseHash(paths.timeline)).toEqual({ name: 'timeline' });
    expect(parseHash(paths.insights)).toEqual({ name: 'insights' });
    expect(parseHash(paths.settings)).toEqual({ name: 'settings' });
    expect(parseHash(paths.detail('x/y z'))).toEqual({ name: 'detail', id: 'x/y z' });
    expect(parseHash(paths.edit('x/y z'))).toEqual({ name: 'edit', id: 'x/y z' });
    expect(parseHash(paths.newEntry())).toEqual({ name: 'new' });
    expect(parseHash(paths.newEntry({ mood: 'relaxed' }))).toEqual({ name: 'new', mood: 'relaxed' });
  });
});

describe('navigation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '#/');
  });

  it('pushes, counting how far into the app the person is', () => {
    window.history.replaceState({ idx: 0 }, '', '#/');
    navigate('#/timeline');
    expect(window.location.hash).toBe('#/timeline');
    expect(window.history.state).toEqual({ idx: 1 });
    navigate('#/entry/abc');
    expect(window.history.state).toEqual({ idx: 2 });
  });

  it('does nothing when asked to go where it already is', () => {
    window.history.replaceState({ idx: 0 }, '', '#/timeline');
    const push = vi.spyOn(window.history, 'pushState');
    navigate('#/timeline');
    expect(push).not.toHaveBeenCalled();
  });

  it('can replace instead of push', () => {
    window.history.replaceState({ idx: 3 }, '', '#/timeline');
    navigate('#/settings', { replace: true });
    expect(window.location.hash).toBe('#/settings');
    expect(window.history.state).toEqual({ idx: 3 });
  });

  it('goes back when there is app history to go back to', () => {
    window.history.replaceState({ idx: 2 }, '', '#/entry/abc');
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    goBack('#/timeline');
    expect(back).toHaveBeenCalledOnce();
    expect(window.location.hash).toBe('#/entry/abc');
  });

  it('replaces with the fallback when the page was opened directly', () => {
    window.history.replaceState({ idx: 0 }, '', '#/entry/abc');
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    goBack('#/timeline');
    expect(back).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('#/timeline');
  });
});
