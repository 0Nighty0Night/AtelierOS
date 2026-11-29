import { NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { Skill } from '@/lib/types';
import { DEFAULT_SKILLS } from '@/lib/defaults';

export const runtime = 'nodejs';

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!id) {
    return NextResponse.json({ error: 'Brak id.' }, { status: 400 });
  }

  const admin = createServiceClient();

  const { data: profile, error } = await admin
    .from('profiles')
    .select(
      'id, display_name, bio, avatar_url, banner_url, skills, streak_count, streak_last_date, email'
    )
    .eq('id', id)
    .maybeSingle();

  if (error || !profile) {
    return NextResponse.json(
      { error: 'Nie znaleziono profilu.' },
      { status: 404 }
    );
  }

  const { data: posts } = await admin
    .from('posts')
    .select(
      'id, user_id, caption, image_data, skills_before, skills_after, mentor_header, mentor_scores, created_at'
    )
    .eq('user_id', id)
    .order('created_at', { ascending: false })
    .limit(50);

  const emailPrefix =
    profile.email && typeof profile.email === 'string'
      ? String(profile.email).split('@')[0]
      : null;
  const displayName = (profile.display_name as string | null) ?? emailPrefix;

  const skills =
    Array.isArray(profile.skills) && profile.skills.length
      ? (profile.skills as Skill[])
      : DEFAULT_SKILLS;

  return NextResponse.json({
    profile: {
      id: profile.id,
      display_name: displayName,
      bio: profile.bio ?? null,
      avatar_url: profile.avatar_url ?? null,
      banner_url: profile.banner_url ?? null,
      skills,
      streak_count: profile.streak_count ?? 0,
      streak_last_date: profile.streak_last_date ?? '',
    },
    posts: (posts ?? []).map((p) => ({
      ...p,
      author: {
        id: profile.id,
        display_name: displayName,
        avatar_url: profile.avatar_url ?? null,
      },
    })),
  });
}
