import { describe, it, expect } from 'vitest';
import {
  aiKeySchema,
  chatRequestSchema,
  createPostBodySchema,
  POST_CAPTION_MAX_CHARS,
  commentBodySchema,
  createMessageSchema,
  friendActionSchema,
  friendsQuerySchema,
  messagesQuerySchema,
  postsQuerySchema,
  thoughtBodySchema,
  thoughtsQuerySchema,
  uuidSchema,
} from '@/lib/schemas';
import {
  CHAT_IMAGE_MAX_BASE64_CHARS,
  CHAT_MESSAGE_MAX_IMAGES,
  CHAT_REQUEST_MAX_MESSAGES,
  MESSAGE_IMAGE_MAX_CHARS,
  MODEL_NAME_MAX_CHARS,
} from '@/lib/constants';

describe('uuidSchema', () => {
  it('accepts a valid v4 UUID', () => {
    expect(
      uuidSchema.safeParse('00000000-0000-4000-8000-000000000000').success
    ).toBe(true);
  });

  it('rejects PostgREST injection-shaped strings', () => {
    // These are the shapes that could previously alter a `.or(...)` filter
    // when interpolated into a PostgREST query string without validation.
    expect(uuidSchema.safeParse('1,addressee_id.eq.1').success).toBe(false);
    expect(uuidSchema.safeParse('1) or (1=1').success).toBe(false);
    expect(uuidSchema.safeParse("1' or '1'='1").success).toBe(false);
  });
});

describe('chatRequestSchema', () => {
  it('accepts a minimal valid body', () => {
    const result = chatRequestSchema.safeParse({
      messages: [{ role: 'user', content: 'hello' }],
    });
    expect(result.success).toBe(true);
  });

  it('rejects an empty messages array', () => {
    expect(chatRequestSchema.safeParse({ messages: [] }).success).toBe(false);
  });

  it('rejects too many messages', () => {
    const tooMany = Array.from(
      { length: CHAT_REQUEST_MAX_MESSAGES + 1 },
      () => ({ role: 'user' as const, content: 'x' })
    );
    expect(chatRequestSchema.safeParse({ messages: tooMany }).success).toBe(
      false
    );
  });

  it('rejects unknown roles', () => {
    expect(
      chatRequestSchema.safeParse({
        messages: [{ role: 'system', content: 'x' }],
      }).success
    ).toBe(false);
  });

  it('rejects too many images per message', () => {
    const images = Array.from({ length: CHAT_MESSAGE_MAX_IMAGES + 1 }, () => ({
      mimeType: 'image/jpeg' as const,
      dataBase64: 'AAAA',
    }));
    expect(
      chatRequestSchema.safeParse({
        messages: [{ role: 'user', content: '', images }],
      }).success
    ).toBe(false);
  });

  it('rejects disallowed image MIME types', () => {
    expect(
      chatRequestSchema.safeParse({
        messages: [
          {
            role: 'user',
            content: '',
            images: [{ mimeType: 'image/gif', dataBase64: 'AA' }],
          },
        ],
      }).success
    ).toBe(false);
  });

  it('rejects oversized base64 payloads', () => {
    const oversized = 'A'.repeat(CHAT_IMAGE_MAX_BASE64_CHARS + 1);
    expect(
      chatRequestSchema.safeParse({
        messages: [
          {
            role: 'user',
            content: '',
            images: [{ mimeType: 'image/png', dataBase64: oversized }],
          },
        ],
      }).success
    ).toBe(false);
  });

  it('rejects too-long content', () => {
    expect(
      chatRequestSchema.safeParse({
        messages: [{ role: 'user', content: 'a'.repeat(8001) }],
      }).success
    ).toBe(false);
  });

  it('rejects unsafe model names', () => {
    expect(
      chatRequestSchema.safeParse({
        messages: [{ role: 'user', content: 'x' }],
        model: 'evil; DROP TABLE',
      }).success
    ).toBe(false);
    expect(
      chatRequestSchema.safeParse({
        messages: [{ role: 'user', content: 'x' }],
        model: 'a'.repeat(MODEL_NAME_MAX_CHARS + 1),
      }).success
    ).toBe(false);
  });

  it('accepts safe model names up to the length limit', () => {
    expect(
      chatRequestSchema.safeParse({
        messages: [{ role: 'user', content: 'x' }],
        model: 'gemini-2.0-flash',
      }).success
    ).toBe(true);
  });

  it('rejects unknown providers', () => {
    expect(
      chatRequestSchema.safeParse({
        messages: [{ role: 'user', content: 'x' }],
        provider: 'openai',
      }).success
    ).toBe(false);
  });
});

describe('postsQuerySchema', () => {
  it('applies defaults when the query is empty', () => {
    const r = postsQuerySchema.parse({});
    expect(r.limit).toBe(40);
    expect(r.offset).toBe(0);
    expect(r.sort).toBe('new');
  });

  it('clamps limit into [1, 100]', () => {
    expect(postsQuerySchema.parse({ limit: '999' }).limit).toBe(100);
    expect(postsQuerySchema.parse({ limit: '-5' }).limit).toBe(1);
    expect(postsQuerySchema.parse({ limit: 'abc' }).limit).toBe(40);
  });

  it('clamps offset to non-negative', () => {
    expect(postsQuerySchema.parse({ offset: '-1' }).offset).toBe(0);
  });

  it('falls back to "new" for invalid sort values', () => {
    expect(postsQuerySchema.parse({ sort: 'bogus' }).sort).toBe('new');
  });

  it('rejects an invalid user_id', () => {
    expect(postsQuerySchema.safeParse({ user_id: 'not-a-uuid' }).success).toBe(
      false
    );
  });

  it('rejects an invalid `before` timestamp', () => {
    expect(postsQuerySchema.safeParse({ before: 'not-a-date' }).success).toBe(
      false
    );
  });

  it('accepts a valid `before` timestamp', () => {
    expect(
      postsQuerySchema.safeParse({ before: '2026-01-01T00:00:00.000Z' })
        .success
    ).toBe(true);
  });
});

describe('commentBodySchema', () => {
  it('accepts a normal comment', () => {
    expect(commentBodySchema.safeParse({ content: 'great work' }).success).toBe(
      true
    );
  });

  it('rejects empty or whitespace-only comments', () => {
    expect(commentBodySchema.safeParse({ content: '' }).success).toBe(false);
    expect(commentBodySchema.safeParse({ content: '   ' }).success).toBe(false);
  });

  it('rejects comments over 500 characters', () => {
    expect(
      commentBodySchema.safeParse({ content: 'a'.repeat(501) }).success
    ).toBe(false);
  });
});

describe('thoughtBodySchema', () => {
  it('accepts a normal thought', () => {
    expect(thoughtBodySchema.safeParse({ content: 'hello' }).success).toBe(
      true
    );
  });

  it('rejects empty thoughts', () => {
    expect(thoughtBodySchema.safeParse({ content: '   ' }).success).toBe(
      false
    );
  });

  it('rejects thoughts over 200 characters', () => {
    expect(
      thoughtBodySchema.safeParse({ content: 'a'.repeat(201) }).success
    ).toBe(false);
  });
});

describe('createMessageSchema', () => {
  const TO = '00000000-0000-4000-8000-000000000000';
  const JPEG_PREFIX = 'data:image/jpeg;base64,';
  const PNG_PREFIX = 'data:image/png;base64,';

  it('accepts a text-only message', () => {
    expect(
      createMessageSchema.safeParse({ to: TO, content: 'hi' }).success
    ).toBe(true);
  });

  it('accepts an image-only message (content defaults to "")', () => {
    expect(
      createMessageSchema.safeParse({
        to: TO,
        imageData: `${JPEG_PREFIX}/9j/AAAA`,
      }).success
    ).toBe(true);
  });

  it('accepts a message with both text and image', () => {
    expect(
      createMessageSchema.safeParse({
        to: TO,
        content: 'hi',
        imageData: `${PNG_PREFIX}iVBORw0KGgo=`,
      }).success
    ).toBe(true);
  });

  it('rejects a non-UUID recipient', () => {
    expect(
      createMessageSchema.safeParse({ to: 'x', content: 'hi' }).success
    ).toBe(false);
  });

  it('rejects empty content with no image', () => {
    expect(
      createMessageSchema.safeParse({ to: TO, content: '' }).success
    ).toBe(false);
  });

  it('rejects whitespace-only content with no image', () => {
    expect(
      createMessageSchema.safeParse({ to: TO, content: '   ' }).success
    ).toBe(false);
  });

  it('rejects a body with neither text nor image', () => {
    expect(createMessageSchema.safeParse({ to: TO }).success).toBe(false);
  });

  it('rejects content over 1000 characters', () => {
    expect(
      createMessageSchema.safeParse({
        to: TO,
        content: 'a'.repeat(1001),
      }).success
    ).toBe(false);
  });

  it('rejects an unsupported image MIME prefix', () => {
    expect(
      createMessageSchema.safeParse({
        to: TO,
        content: '',
        imageData: 'data:application/pdf;base64,JVBERi0=',
      }).success
    ).toBe(false);
  });

  it('rejects an image payload that is not a data URL at all', () => {
    expect(
      createMessageSchema.safeParse({
        to: TO,
        content: '',
        imageData: 'https://evil.example/x.png',
      }).success
    ).toBe(false);
  });

  it('rejects an oversized image data URL', () => {
    // The prefix alone plus one extra byte already exceeds the cap, so the
    // `max` on `messageImageSchema` fails before `refine` even gets to run.
    const huge = `${JPEG_PREFIX}${'A'.repeat(MESSAGE_IMAGE_MAX_CHARS)}`;
    expect(
      createMessageSchema.safeParse({
        to: TO,
        content: '',
        imageData: huge,
      }).success
    ).toBe(false);
  });
});

describe('friendActionSchema', () => {
  it('accepts every documented action', () => {
    for (const action of ['request', 'accept', 'decline', 'remove'] as const) {
      expect(
        friendActionSchema.safeParse({
          targetId: '00000000-0000-4000-8000-000000000000',
          action,
        }).success
      ).toBe(true);
    }
  });

  it('rejects unknown actions', () => {
    expect(
      friendActionSchema.safeParse({
        targetId: '00000000-0000-4000-8000-000000000000',
        action: 'block',
      }).success
    ).toBe(false);
  });
});

describe('aiKeySchema', () => {
  it('defaults provider to gemini and apiKey to empty', () => {
    const r = aiKeySchema.parse({});
    expect(r.provider).toBe('gemini');
    expect(r.apiKey).toBe('');
  });

  it('rejects unknown providers', () => {
    expect(
      aiKeySchema.safeParse({ provider: 'openai', apiKey: 'x' }).success
    ).toBe(false);
  });
});

describe('messagesQuerySchema', () => {
  it('accepts an empty query', () => {
    expect(messagesQuerySchema.safeParse({}).success).toBe(true);
  });

  it('rejects an invalid `with` UUID', () => {
    expect(messagesQuerySchema.safeParse({ with: 'x' }).success).toBe(false);
  });
});

describe('friendsQuerySchema', () => {
  it('accepts an empty query', () => {
    expect(friendsQuerySchema.safeParse({}).success).toBe(true);
  });

  it('rejects an invalid user_id', () => {
    expect(friendsQuerySchema.safeParse({ user_id: 'x' }).success).toBe(false);
  });
});

describe('thoughtsQuerySchema', () => {
  it('accepts scope=friends', () => {
    expect(thoughtsQuerySchema.safeParse({ scope: 'friends' }).success).toBe(
      true
    );
  });

  it('rejects unknown scopes', () => {
    expect(thoughtsQuerySchema.safeParse({ scope: 'all' }).success).toBe(
      false
    );
  });
});

describe('createPostBodySchema', () => {
  const image = 'data:image/png;base64,iVBORw0KGgo=';

  it('przyjmuje minimalny post i ustawia domyślne tablice', () => {
    const r = createPostBodySchema.parse({ imageDataUrl: image });
    expect(r.caption).toBe('');
    expect(r.skillsBefore).toEqual([]);
  });

  it('odrzuca obraz innego typu niż image/*', () => {
    expect(
      createPostBodySchema.safeParse({
        imageDataUrl: 'data:text/html;base64,AAAA',
      }).success
    ).toBe(false);
  });

  it('odrzuca podpis dłuższy niż limit', () => {
    expect(
      createPostBodySchema.safeParse({
        imageDataUrl: image,
        caption: 'x'.repeat(POST_CAPTION_MAX_CHARS + 1),
      }).success
    ).toBe(false);
  });

  it('przycina oceny mentora do skali 0–10', () => {
    const r = createPostBodySchema.parse({
      imageDataUrl: image,
      mentorScores: [
        { label: 'a', value: 85 },
        { label: 'b', value: -3 },
      ],
    });
    expect(r.mentorScores?.map((s) => s.value)).toEqual([10, 0]);
  });
});
