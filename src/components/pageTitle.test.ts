import { describe, expect, it } from 'vitest';
import { pageTitle } from './pageTitle';

describe('pageTitle', () => {
  it('names each screen', () => {
    expect(pageTitle('/')).toBe('Today · Plant Dashboard');
    expect(pageTitle('/garden')).toBe('Garden · Plant Dashboard');
    expect(pageTitle('/garden/areas/new')).toBe('New Area · Plant Dashboard');
    expect(pageTitle('/garden/areas/abc')).toBe('Area · Plant Dashboard');
    expect(pageTitle('/garden/areas/abc/edit')).toBe('Edit Area · Plant Dashboard');
    expect(pageTitle('/garden/areas/abc/soil/new')).toBe('New soil test · Plant Dashboard');
    expect(pageTitle('/garden/areas/abc/soil/t1')).toBe('Soil test · Plant Dashboard');
    expect(pageTitle('/plants/new')).toBe('Add a Plant · Plant Dashboard');
    expect(pageTitle('/plants/p1')).toBe('Plant · Plant Dashboard');
    expect(pageTitle('/shed/s1/edit')).toBe('Edit Supply · Plant Dashboard');
    expect(pageTitle('/settings')).toBe('Settings · Plant Dashboard');
  });

  it('falls back to the app name', () => {
    expect(pageTitle('/nowhere')).toBe('Plant Dashboard');
  });
});
