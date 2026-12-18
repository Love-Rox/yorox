import { Link } from 'waku';
import { getRequest } from 'waku/router/server';
import { notFound } from '../../../server/route-intent';
import { Avatar } from '../../../components/avatar';
import { FollowButton } from '../../../components/follow-button';
import { ServiceIcon, serviceLinkLabel } from '../../../components/service-icon';
import { ActorKindBadge } from '../../../components/actor-kind';
import { Markdown } from '../../../lib/markdown';
import { getCurrentUser } from '../../../server/current-user';
import {
  countFollowers,
  getDb,
  getGroupByHandle,
  listGroupEvents,
  listGroupPosts,
  listOrganizers,
} from '../../../server/data';
import { hasGroupPermission } from '../../../server/route-auth';

const DATE_FMT = new Intl.DateTimeFormat('ja-JP', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Tokyo',
});

export default async function GroupPage({
  params: { handle },
}: {
  params: { handle: string };
}) {
  const db = await getDb();
  const result = await getGroupByHandle(db, handle);
  if (!result) return notFound();

  const { actor, group } = result;
  const user = await getCurrentUser();
  const canCreate = user
    ? await hasGroupPermission(db, actor.id, user.actorId, 'event.create')
    : false;
  const canSettings = user
    ? (await hasGroupPermission(db, actor.id, user.actorId, 'group.settings')) ||
      (await hasGroupPermission(db, actor.id, user.actorId, 'member.manage'))
    : false;
  const events = await listGroupEvents(db, actor.id, { includeDrafts: canCreate });
  const organizers = await listOrganizers(db, actor.id);
  const followerCount = await countFollowers(db, actor.id);
  const { isFollowing } = await import('../../../domain/follow');
  const following = user ? await isFollowing(db, user.actorId, actor.id) : false;
  const posts = await listGroupPosts(db, actor.id);

  return (
    <div>
      <title>{`${actor.displayName} - Yorox`}</title>
      {(() => {
        const origin = new URL(getRequest().url).origin;
        const desc = group.descriptionMd
          ? group.descriptionMd.replace(/[#*_`>\-]/g, '').slice(0, 120)
          : `${actor.displayName} のイベント - Yorox`;
        return (
          <>
            <meta property="og:type" content="website" />
            <meta property="og:site_name" content="Yorox" />
            <meta property="og:title" content={actor.displayName} />
            <meta property="og:description" content={desc} />
            <meta property="og:url" content={`${origin}/g/${handle}`} />
            <meta property="og:image" content={`${origin}/g/${handle}/ogp.png`} />
            <meta property="og:image:width" content="1200" />
            <meta property="og:image:height" content="630" />
            <meta name="twitter:card" content="summary_large_image" />
            <meta name="description" content={desc} />
          </>
        );
      })()}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="display t-xl">{actor.displayName}</h1>
            <ActorKindBadge kind="group" isPersonal={group.isPersonal} />
          </div>
          <p className="meta-mono mt-1 text-sm text-neutral">
            @{actor.handle}
            {followerCount > 0 && (
              <span className="ml-3">フォロワー {followerCount}</span>
            )}
          </p>
          {group.isPersonal && (
            <p className="mt-1 text-sm text-neutral">
              これは <b>@{actor.handle} の主催ページ</b>(個人グループ)です。本人のプロフィールは{' '}
              <Link to={`/u/${actor.handle}`} className="link">
                @{actor.handle} のプロフィール
              </Link>
            </p>
          )}
        </div>
        <span className="flex flex-wrap gap-2">
          {user && (
            <FollowButton
              targetActorId={actor.id}
              following={following}
              backPath={`/g/${handle}`}
              quiet={canCreate}
            />
          )}
          {canSettings && (
            <Link to={`/g/${handle}/settings`} className="btn-quiet">
              設定
            </Link>
          )}
          {canCreate && (
            <Link to={`/g/${handle}/events/new`} className="btn">
              イベント作成
            </Link>
          )}
        </span>
      </div>
      {actor.profileLinks && actor.profileLinks.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-4 text-sm">
          {actor.profileLinks.map((link) => (
            <li key={link}>
              <a
                href={link}
                className="link inline-flex items-center gap-1"
                rel="me noreferrer"
                target="_blank"
              >
                <ServiceIcon url={link} />
                {serviceLinkLabel(link)}
              </a>
            </li>
          ))}
        </ul>
      )}

      {group.descriptionMd && (
        <div className="mt-4">
          <Markdown source={group.descriptionMd} />
        </div>
      )}

      {organizers.length > 0 && (
        <section className="mt-6">
          <h2 className="meta-mono text-sm text-neutral">運営メンバー</h2>
          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {organizers.map((o) => (
              <li key={o.actorId} className="flex items-center gap-2">
                <Avatar avatarUrl={o.avatarUrl} displayName={o.displayName} size="sm" />
                {o.handle ? (
                  <Link to={`/u/${o.handle}`} className="link font-bold">
                    {o.displayName}
                  </Link>
                ) : (
                  <span className="font-bold">{o.displayName}</span>
                )}
                <span className="meta-mono ml-1 text-sm text-neutral">({o.roleName})</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ---- タイムライン(お知らせ投稿) ---- */}
      {(posts.length > 0 || canCreate) && (
        <section id="timeline" className="mt-8 scroll-mt-4">
          <h2 className="meta-mono border-b border-rule-strong pb-2 text-sm text-neutral">
            タイムライン
          </h2>
          {canCreate && (
            <form method="post" action={`/g/${handle}/posts`} className="mt-3">
              <textarea
                name="body"
                rows={3}
                required
                maxLength={3000}
                className="input leading-relaxed"
                placeholder="グループからのお知らせを投稿(Markdown 可)。フォロワーのタイムラインにも届きます"
              />
              <button type="submit" className="btn-quiet mt-2 cursor-pointer">
                投稿する
              </button>
            </form>
          )}
          {posts.length > 0 && (
            <ul className="mt-2">
              {posts.map((post) => (
                <li key={post.id} className="border-b border-rule py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="meta-mono text-sm text-neutral">
                      {DATE_FMT.format(post.createdAt)}
                      {post.authorName && <span className="ml-2">by {post.authorName}</span>}
                    </div>
                    {(user?.actorId === post.authorActorId || canSettings) && (
                      <form method="post" action={`/g/${handle}/posts/${post.id}/delete`}>
                        <button
                          type="submit"
                          className="min-h-11 cursor-pointer text-sm text-neutral underline underline-offset-3 hover:text-danger"
                        >
                          削除
                        </button>
                      </form>
                    )}
                  </div>
                  <div className="mt-1">
                    <Markdown source={post.bodyMd} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {group.tokushoho && (
        <p className="mt-6 text-sm">
          <Link to={`/g/${handle}/legal/tokushoho`} className="link">
            特定商取引法に基づく表記
          </Link>
        </p>
      )}

      <p className="meta-mono mt-10 border-b border-rule-strong pb-2 text-sm text-neutral">
        イベント · {events.length}件
      </p>
      {events.length === 0 ? (
        <p className="mt-4 text-neutral">イベントはまだありません。</p>
      ) : (
        <ul>
          {events.map((event) => (
            <li key={event.id} className="border-b border-rule py-4">
              <div className="min-w-0">
                <Link to={`/g/${handle}/events/${event.id}`} className="event-row__title">
                  {event.title}
                </Link>
                {event.visibility === 'draft' && (
                  <span className="badge ml-2 align-middle">
                    下書き
                  </span>
                )}
                <div className="meta-mono mt-1 text-sm text-neutral">
                  {DATE_FMT.format(event.startsAt)}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export const getConfig = async () => {
  return {
    render: 'dynamic',
  } as const;
};
