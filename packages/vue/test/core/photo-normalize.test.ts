import { describe, expect, it } from 'vite-plus/test'
import { normalizePhotos, PhotoValidationError } from '../../src/core/photo/normalize'

describe('photo normalization', () => {
  it('returns valid photos without transforming application data', () => {
    const result = normalizePhotos([{ id: 'a', src: '/a.jpg', width: 1200, height: 800 }], {
      owner: 'PhotoAlbum',
    })

    expect(result.issues).toEqual([])
    expect(result.photos).toEqual([{ id: 'a', src: '/a.jpg', width: 1200, height: 800 }])
  })

  it('throws for empty src, invalid dimensions and duplicate ids by default', () => {
    expect(() =>
      normalizePhotos(
        [
          { id: 'empty', src: '', width: 0, height: Number.NaN },
          { id: 'dup', src: '/a.jpg', width: 100, height: 100 },
          { id: 'dup', src: '/b.jpg', width: 100, height: 100 },
        ],
        { owner: 'PhotoGroup' },
      ),
    ).toThrow(
      /missing a non-empty src[\s\S]*invalid width[\s\S]*invalid height[\s\S]*share the id "dup"/,
    )
  })

  const size = { width: 10, height: 10 }
  it.each([
    {
      name: 'no id: the src is the id',
      photos: [{ src: '/a.jpg' }, { src: '/b.jpg' }],
      ids: ['/a.jpg', '/b.jpg'],
      issues: [],
    },
    {
      name: 'an explicit id wins',
      photos: [{ id: 'a', src: '/a.jpg' }, { src: '/b.jpg' }],
      ids: ['a', '/b.jpg'],
      issues: [],
    },
    {
      name: 'the same src twice without an id',
      photos: [{ src: '/a.jpg' }, { id: 'b', src: '/b.jpg' }, { src: '/a.jpg' }],
      ids: ['/a.jpg', 'b', '/a.jpg'],
      issues: [
        'PhotoAlbum: photos "/a.jpg" and "/a.jpg" share the id "/a.jpg"; give each of them its own `id`',
        'PhotoAlbum: photos "/a.jpg" and "/a.jpg" share the id "/a.jpg"; give each of them its own `id`',
      ],
    },
    {
      name: 'the same explicit id twice',
      photos: [
        { id: 'x', src: '/a.jpg' },
        { id: 'x', src: '/b.jpg' },
      ],
      ids: ['x', 'x'],
      issues: [
        'PhotoAlbum: photos "/a.jpg" and "/b.jpg" share the id "x"; give each of them its own `id`',
        'PhotoAlbum: photos "/a.jpg" and "/b.jpg" share the id "x"; give each of them its own `id`',
      ],
    },
  ])('resolves ids: $name', ({ photos, ids, issues }) => {
    const result = normalizePhotos(
      photos.map((photo) => ({ ...photo, ...size })),
      { owner: 'PhotoAlbum', onInvalid: 'return' },
    )
    expect(result.photos.map((photo) => photo.id)).toEqual(ids)
    expect(result.issues.map((issue) => [issue.code, issue.message])).toEqual(
      issues.map((message) => ['duplicate-id', message]),
    )
  })

  it.each([null, undefined, [], 42, 'photo'])(
    'reports non-object entry %j as a structured issue',
    (value) => {
      try {
        normalizePhotos([value], { owner: 'PhotoAlbum' })
        throw new Error('expected validation to fail')
      } catch (error) {
        expect(error).toBeInstanceOf(PhotoValidationError)
        expect((error as PhotoValidationError).issues[0]?.code).toBe('invalid-item')
      }
    },
  )

  it('marks every duplicate entry invalid when dropping', () => {
    const result = normalizePhotos(
      [
        { id: 'dup', src: '/a.jpg', width: 1, height: 1 },
        { id: 'dup', src: '/b.jpg', width: 1, height: 1 },
      ],
      { owner: 'PhotoGroup', onInvalid: 'drop' },
    )
    expect(result.photos).toEqual([])
    expect(result.issues).toHaveLength(2)
  })

  it('can explicitly drop invalid photos', () => {
    const result = normalizePhotos(
      [
        { id: 'good', src: '/good.jpg', width: 100, height: 100 },
        { id: 'bad', src: '', width: 100, height: 100 },
      ],
      { owner: 'PhotoAlbum', onInvalid: 'drop' },
    )

    expect(result.photos.map((photo) => photo.id)).toEqual(['good'])
    expect(result.issues.map((issue) => issue.code)).toEqual(['missing-src'])
  })

  it.each([
    { field: 'alt', value: 42 },
    { field: 'caption', value: {} },
    { field: 'description', value: false },
    { field: 'thumbSrc', value: [] },
    { field: 'srcset', value: 1 },
  ])('rejects malformed optional $field values', ({ field, value }) => {
    expect(() =>
      normalizePhotos(
        [
          {
            id: 'optional',
            src: '/optional.jpg',
            width: 10,
            height: 10,
            [field]: value,
          },
        ],
        { owner: 'Photo' },
      ),
    ).toThrow(`field "${field}" must be a string`)
  })

  // A CMS often returns numbers as text; `invalid width 100` alone would look right to its reader.
  it('says when a dimension is a string', () => {
    expect(() =>
      normalizePhotos([{ id: 'cms', src: '/x.jpg', width: '100' as never, height: 10 }], {
        owner: 'PhotoAlbum',
      }),
    ).toThrow('invalid width "100" (a string, not a number)')
  })

  it.each([Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -1])(
    'rejects non-finite or negative dimensions',
    (width) => {
      expect(() =>
        normalizePhotos([{ id: 'bad-size', src: '/x.jpg', width, height: 10 }], {
          owner: 'PhotoAlbum',
        }),
      ).toThrow(/invalid width/)
    },
  )

  it('rejects class instances instead of treating them as plain photo data', () => {
    class PhotoRecord {
      id = 'class-photo'
      src = '/class.jpg'
      width = 10
      height = 10
    }
    expect(() => normalizePhotos([new PhotoRecord()], { owner: 'PhotoAlbum' })).toThrow(
      /plain object/,
    )
  })

  it('preserves arbitrary non-null metadata objects', () => {
    const meta = new Date(0)
    const [photo] = normalizePhotos(
      [{ id: 'meta', src: '/meta.jpg', width: 10, height: 10, meta }],
      { owner: 'Photo' },
    ).photos
    expect(photo?.meta).toBe(meta)
  })

  it.each([null, 42, 'meta'])('rejects primitive metadata %j', (meta) => {
    expect(() =>
      normalizePhotos([{ id: 'meta', src: '/meta.jpg', width: 10, height: 10, meta }], {
        owner: 'Photo',
      }),
    ).toThrow(/field "meta" must be an object/)
  })
})
