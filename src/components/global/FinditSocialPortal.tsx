import { Heart, MessageCircle, Plus, Send, UserPlus, Users, Video } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SocialPost } from '../../types/globalPlatform';
import type { LanguageCode, MarketplaceUser } from '../../types/marketplace';

interface FinditSocialPortalProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  language: LanguageCode;
  onOpenAuth: () => void;
  onOpenChat: () => void;
  onNotify: (msg: string) => void;
}

const POST_TYPES = [
  { id: 'all', label: 'All Feed' },
  { id: 'post', label: 'Posts' },
  { id: 'story', label: 'Stories' },
  { id: 'forum', label: 'Discussion Forums' },
  { id: 'short_video', label: 'Short Video Links' },
  { id: 'long_video', label: 'Long Video Links' },
] as const;

const GROUPS = [
  { slug: 'all', label: 'All Groups' },
  { slug: 'ethiopia-founders', label: '#ethiopia-founders' },
  { slug: 'solar-and-ev', label: '#solar-and-ev' },
  { slug: 'coffee-exporters', label: '#coffee-exporters' },
  { slug: 'tech-and-ai', label: '#tech-and-ai' },
  { slug: 'sports-fans', label: '#sports-fans' },
];

export function FinditSocialPortal({
  authToken,
  language,
  onOpenAuth,
  onOpenChat,
  onNotify,
}: FinditSocialPortalProps) {
  const isAm = language === 'am';
  const [postType, setPostType] = useState('all');
  const [group, setGroup] = useState('all');
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [openCommentsId, setOpenCommentsId] = useState<number | null>(null);
  const [commentsMap, setCommentsMap] = useState<
    Record<number, Array<{ id: number; user_name: string; body: string; created_at: string }>>
  >({});
  const [commentInput, setCommentInput] = useState('');

  // Composer
  const [newType, setNewType] = useState<'post' | 'photo' | 'short_video' | 'long_video' | 'story' | 'forum'>('post');
  const [newGroup, setNewGroup] = useState('ethiopia-founders');
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newEmbedUrl, setNewEmbedUrl] = useState('');

  async function loadPosts() {
    const params = new URLSearchParams();
    if (postType !== 'all') params.set('type', postType);
    if (group !== 'all') params.set('group', group);
    const res = await fetch(`/api/global/social/posts?${params.toString()}`);
    if (res.ok) {
      const d = await res.json();
      setPosts(d.posts || []);
    }
  }

  useEffect(() => {
    loadPosts();
  }, [postType, group]);

  async function handlePublishPost(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) {
      onOpenAuth();
      return;
    }
    const res = await fetch('/api/global/social/posts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        post_type: newType,
        group_slug: newGroup,
        title: newTitle,
        body: newBody,
        embed_url: newEmbedUrl,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not publish post.');
      return;
    }
    onNotify('Published to FINDIT SOCIAL!');
    setNewTitle('');
    setNewBody('');
    setNewEmbedUrl('');
    loadPosts();
  }

  async function handleLike(postId: number) {
    if (!authToken) {
      onOpenAuth();
      return;
    }
    const res = await fetch(`/api/global/social/posts/${postId}/like`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      loadPosts();
    }
  }

  async function handleFollow(authorId: number) {
    if (!authToken) {
      onOpenAuth();
      return;
    }
    const res = await fetch('/api/global/follow', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ targetUserId: authorId }),
    });
    const d = await res.json();
    if (res.ok) {
      onNotify(d.following ? 'Following creator.' : 'Unfollowed creator.');
    } else {
      onNotify(d.error || 'Could not update follow.');
    }
  }

  async function toggleComments(postId: number) {
    if (openCommentsId === postId) {
      setOpenCommentsId(null);
      return;
    }
    setOpenCommentsId(postId);
    const res = await fetch(`/api/global/social/posts/${postId}/comments`);
    if (res.ok) {
      const d = await res.json();
      setCommentsMap((prev) => ({ ...prev, [postId]: d.comments || [] }));
    }
  }

  async function handleAddComment(postId: number) {
    if (!authToken) {
      onOpenAuth();
      return;
    }
    if (!commentInput.trim()) return;
    const res = await fetch(`/api/global/social/posts/${postId}/comments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ body: commentInput.trim() }),
    });
    if (res.ok) {
      setCommentInput('');
      const cRes = await fetch(`/api/global/social/posts/${postId}/comments`);
      if (cRes.ok) {
        const d = await cRes.json();
        setCommentsMap((prev) => ({ ...prev, [postId]: d.comments || [] }));
      }
      loadPosts();
    }
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="bg-[#0F291E] dark:bg-[#0B1711] text-[#FAF8F3] rounded-3xl p-6 sm:p-8 border border-[#C59B38]/35 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-[#E2BC5B]">
            <Users className="w-4 h-4" />
            <span>DIVISION C · FINDIT SOCIAL, FORUMS &amp; VIDEO HUB</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold">
            {isAm ? 'ማህበራዊ አውታረ መረብ፣ ቡድኖች እና የውይይት መድረክ' : 'Community Feed, Groups, Stories & Discussion Forums'}
          </h1>
          <p className="text-xs sm:text-sm text-[#D1DDD6]">
            Connect with verified Ethiopian entrepreneurs, follow creators, discuss trade &amp; sports, or share authorized video links.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenChat}
          className="px-4 py-2.5 rounded-xl bg-[#C59B38] text-[#0C120F] text-xs font-bold self-start"
        >
          Open Direct Messaging
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Sidebar: Groups & Filters */}
        <aside className="lg:col-span-4 space-y-5">
          <form
            onSubmit={handlePublishPost}
            className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3"
          >
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#C59B38]" />
              <span>Share Update, Story, or Forum Topic</span>
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as any)}
                className="px-2.5 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
              >
                <option value="post">Community Post</option>
                <option value="story">Story</option>
                <option value="forum">Forum Discussion</option>
                <option value="short_video">Short Video Link</option>
                <option value="long_video">Long Video Link</option>
              </select>
              <select
                value={newGroup}
                onChange={(e) => setNewGroup(e.target.value)}
                className="px-2.5 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
              >
                {GROUPS.filter((g) => g.slug !== 'all').map((g) => (
                  <option key={g.slug} value={g.slug}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Headline (Optional)"
              className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <textarea
              required
              rows={3}
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              placeholder="Share news, ask the community, or review a product..."
              className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <input
              type="url"
              value={newEmbedUrl}
              onChange={(e) => setNewEmbedUrl(e.target.value)}
              placeholder="Video / Stream Link (https://... Optional)"
              className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold"
            >
              {authToken ? 'Publish to Feed' : 'Sign In to Post'}
            </button>
          </form>

          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#5A635D]">Topic Groups</h3>
            <div className="space-y-1">
              {GROUPS.map((g) => (
                <button
                  key={g.slug}
                  type="button"
                  onClick={() => setGroup(g.slug)}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                    group === g.slug
                      ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]'
                      : 'hover:bg-[#FAF8F3] dark:hover:bg-[#1A251F]'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Main Feed */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {POST_TYPES.map((pt) => (
              <button
                key={pt.id}
                type="button"
                onClick={() => setPostType(pt.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 ${
                  postType === pt.id
                    ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]'
                    : 'bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C]'
                }`}
              >
                {pt.label}
              </button>
            ))}
          </div>

          {posts.map((post) => (
            <article
              key={post.id}
              className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold">{post.author_name}</span>
                    <span className="font-mono text-[11px] text-[#9E7823] dark:text-[#E2BC5B]">
                      #{post.group_slug} · {post.post_type.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-[#78827C]">{post.created_at?.slice(0, 16)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleFollow(post.author_id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] text-[11px] font-semibold hover:border-[#C59B38]"
                >
                  <UserPlus className="w-3 h-3" />
                  <span>Follow</span>
                </button>
              </div>

              {post.title && <h3 className="font-display text-base font-bold">{post.title}</h3>}
              <p className="text-xs sm:text-sm text-[#353D38] dark:text-[#CBD5CE] leading-relaxed">{post.body}</p>

              {post.embed_url && (
                <a
                  href={post.embed_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#C59B38]/40 text-xs font-semibold text-[#0F291E] dark:text-[#E2BC5B]"
                >
                  <Video className="w-4 h-4" />
                  <span>Open Linked Video / Stream</span>
                </a>
              )}

              <div className="pt-2 border-t border-[#EFEAE0] dark:border-[#1E2B24] flex items-center gap-4 text-xs">
                <button
                  type="button"
                  onClick={() => handleLike(post.id)}
                  className="inline-flex items-center gap-1.5 font-semibold hover:text-[#C59B38]"
                >
                  <Heart className="w-4 h-4" />
                  <span className="tabular-nums">{post.likes_count} Likes</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleComments(post.id)}
                  className="inline-flex items-center gap-1.5 font-semibold hover:text-[#C59B38]"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span className="tabular-nums">{post.comments_count} Comments</span>
                </button>
              </div>

              {openCommentsId === post.id && (
                <div className="pt-3 space-y-2.5 border-t border-[#EFEAE0] dark:border-[#1E2B24]">
                  {(commentsMap[post.id] || []).map((c) => (
                    <div key={c.id} className="p-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] text-xs">
                      <span className="font-bold mr-2">{c.user_name}:</span>
                      <span>{c.body}</span>
                    </div>
                  ))}
                  <div className="flex gap-2">
                    <input
                      value={commentInput}
                      onChange={(e) => setCommentInput(e.target.value)}
                      placeholder="Write a comment..."
                      className="flex-1 px-3 py-1.5 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddComment(post.id)}
                      className="px-3 py-1.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
