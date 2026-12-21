import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, MapPin, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { StoryRing } from '@contract/api-types';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { ago } from '@/lib/format';
import { Avatar, Button, Chip, Dialog, RingAvatar, Spinner, Textarea, useToast } from './ui';

const MAX_PHOTOS = 10;
const MAX_TOPICS = 3;
const MAX_SHORT_SECONDS = 60;

const videoSeconds = (file: File) =>
  new Promise<number>((resolve) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => {
      URL.revokeObjectURL(v.src);
      resolve(v.duration);
    };
    v.onerror = () => resolve(0);
    v.src = URL.createObjectURL(file);
  });

/** New post: words first, photos optional (or one video, which makes a Short), up to 3 topics. */
export function Composer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [topicIds, setTopicIds] = useState<number[]>([]);
  const [location, setLocation] = useState('');
  const topics = useQuery({ queryKey: ['topics'], queryFn: api.topics, staleTime: Infinity });
  const previews = files.map((f) => ({ file: f, url: URL.createObjectURL(f) }));
  const isShort = files[0]?.type.startsWith('video/');

  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [files]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = () => {
    setCaption('');
    setFiles([]);
    setTopicIds([]);
    setLocation('');
  };

  const pick = async (list: FileList | null) => {
    if (!list?.length) return;
    const chosen = [...list];
    const video = chosen.find((f) => f.type.startsWith('video/'));
    if (video) {
      if ((await videoSeconds(video)) > MAX_SHORT_SECONDS + 0.5) {
        toast({
          title: 'Video too long',
          body: `Shorts can be up to ${MAX_SHORT_SECONDS} seconds.`,
          tone: 'error',
        });
        return;
      }
      setFiles([video]);
      return;
    }
    setFiles((cur) =>
      (cur[0]?.type.startsWith('video/') ? chosen : [...cur, ...chosen]).slice(0, MAX_PHOTOS)
    );
  };

  const post = useMutation({
    mutationFn: async () => {
      const media = await Promise.all(files.map((f) => api.upload(f)));
      return api.posts.create({
        caption: caption.trim(),
        mediaIds: media.map((m) => m.id),
        taggedUserIds: [],
        topicIds,
        location: location.trim() || null,
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['feed'] });
      void qc.invalidateQueries({ queryKey: ['user-posts'] });
      toast({ title: isShort ? 'Short posted' : 'Posted', body: 'Your tea is out.' });
      reset();
      onClose();
    },
    onError: (e: Error) => toast({ title: 'Could not post', body: e.message, tone: 'error' }),
  });

  const canPost = (caption.trim() || files.length) && caption.length <= 2200;

  return (
    <Dialog open={open} onClose={onClose} wide>
      <div className="flex flex-col gap-5">
        <h2 className="font-display text-[30px] leading-none">New post</h2>
        <div className="flex gap-3">
          <Avatar user={user} size="md" />
          <Textarea
            autoFocus
            rows={4}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="What’s the tea?"
            maxLength={2200}
            className="bg-transparent px-0 text-[18px] focus:border-transparent"
          />
        </div>

        {previews.length ? (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {previews.map((p, i) => (
              <div
                key={p.url}
                className="relative h-36 w-28 shrink-0 overflow-hidden rounded-xl bg-card">
                {p.file.type.startsWith('video/') ? (
                  <video src={p.url} className="size-full object-cover" muted />
                ) : (
                  <img src={p.url} alt="" className="size-full object-cover" />
                )}
                <button
                  aria-label="Remove"
                  onClick={() => setFiles((cur) => cur.filter((_, j) => j !== i))}
                  className="absolute right-1.5 top-1.5 flex size-7 items-center justify-center rounded-full bg-black/60">
                  <X className="size-4" />
                </button>
              </div>
            ))}
            {!isShort && files.length < MAX_PHOTOS ? (
              <button
                onClick={() => fileInput.current?.click()}
                className="flex h-36 w-28 shrink-0 items-center justify-center rounded-xl border border-dashed border-input text-muted-foreground hover:text-foreground">
                <Plus className="size-6" strokeWidth={1.4} />
              </button>
            ) : null}
          </div>
        ) : (
          <button
            onClick={() => fileInput.current?.click()}
            className="flex h-28 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-input text-muted-foreground transition hover:border-rose/50 hover:text-foreground">
            <ImagePlus className="size-6" strokeWidth={1.3} />
            <span className="text-[14px]">Add photos or a short video</span>
          </button>
        )}
        <input
          ref={fileInput}
          type="file"
          accept="image/*,video/mp4,video/quicktime"
          multiple
          hidden
          onChange={(e) => (void pick(e.target.files), (e.target.value = ''))}
        />

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="eyebrow">Topics</span>
            <span className="text-[13px] text-muted-foreground">
              {topicIds.length} of {MAX_TOPICS}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {topics.data?.map((t) => {
              const active = topicIds.includes(t.id);
              return (
                <Chip
                  key={t.id}
                  active={active}
                  onClick={() =>
                    setTopicIds((cur) =>
                      active
                        ? cur.filter((x) => x !== t.id)
                        : cur.length >= MAX_TOPICS
                          ? cur
                          : [...cur, t.id]
                    )
                  }>
                  {t.name}
                </Chip>
              );
            })}
          </div>
        </div>

        <label className="flex h-12 items-center gap-3 rounded-xl bg-card px-4">
          <MapPin className="size-4 text-muted-foreground" strokeWidth={1.5} />
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Add a location"
            maxLength={80}
            className="flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
          />
        </label>

        <Button
          variant="brand"
          size="lg"
          disabled={!canPost}
          loading={post.isPending}
          onClick={() => post.mutate()}>
          {post.isPending ? 'Posting…' : 'Post'}
        </Button>
      </div>
    </Dialog>
  );
}

// ---------- stories ----------

function StoryComposer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const url = file ? URL.createObjectURL(file) : null;
  const share = useMutation({
    mutationFn: async () => api.stories.create((await api.upload(file!)).id, caption.trim()),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['stories'] });
      toast({ title: 'Added to your story', body: 'It stays up for 24 hours.' });
      setFile(null);
      setCaption('');
      onClose();
    },
    onError: (e: Error) => toast({ title: 'Could not share', body: e.message, tone: 'error' }),
  });
  return (
    <Dialog open={open} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <h2 className="font-display text-[28px]">Your story</h2>
        <label className="relative flex aspect-[9/14] cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed border-input bg-card text-muted-foreground">
          {url ? (
            <img src={url} alt="" className="absolute inset-0 size-full object-cover" />
          ) : (
            <ImagePlus className="size-7" strokeWidth={1.3} />
          )}
          <input
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>
        <input
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="Add a line… what’s the tea?"
          maxLength={200}
          className="h-12 rounded-xl bg-card px-4 text-[15px] outline-none placeholder:text-muted-foreground"
        />
        <Button
          variant="brand"
          disabled={!file}
          loading={share.isPending}
          onClick={() => share.mutate()}>
          Share to story
        </Button>
      </div>
    </Dialog>
  );
}

function StoryViewer({ ring, onClose }: { ring: StoryRing | null; onClose: () => void }) {
  const qc = useQueryClient();
  const stories = useQuery({
    queryKey: ['stories', ring?.user.id],
    queryFn: () => api.stories.forUser(ring!.user.id),
    enabled: !!ring,
  });
  const [i, setI] = useState(0);
  const list = stories.data ?? [];
  const story = list[i];

  useEffect(() => {
    setI(0);
  }, [ring]);
  useEffect(() => {
    if (!story) return;
    const t = setTimeout(() => (i < list.length - 1 ? setI(i + 1) : close()), 5000);
    return () => clearTimeout(t);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => {
    void qc.invalidateQueries({ queryKey: ['stories'] });
    onClose();
  };

  return (
    <Dialog
      open={ring !== null}
      onClose={close}
      className="overflow-hidden bg-black p-0 sm:max-w-sm">
      <div className="relative aspect-[9/16] w-full">
        {story ? (
          <img
            key={story.id}
            src={story.media.url}
            alt=""
            className="absolute inset-0 size-full object-cover animate-fade-in"
          />
        ) : (
          <Spinner className="absolute inset-0 m-auto" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/70" />
        <div className="absolute inset-x-3 top-3 flex gap-1">
          {list.map((s, j) => (
            <span key={s.id} className="h-[2px] flex-1 overflow-hidden rounded-full bg-white/30">
              <span
                className={cn(
                  'block h-full bg-white',
                  j < i ? 'w-full' : j === i ? 'w-full origin-left animate-[grow_5s_linear]' : 'w-0'
                )}
              />
            </span>
          ))}
        </div>
        <div className="absolute left-4 top-7 flex items-center gap-2.5">
          <Avatar user={ring?.user} size="sm" />
          <span className="text-[14.5px] font-medium text-white">{ring?.user.displayName}</span>
          {story ? <span className="text-[13px] text-white/70">{ago(story.createdAt)}</span> : null}
        </div>
        {story?.caption ? (
          <p className="absolute inset-x-5 bottom-6 text-[16px] text-white">{story.caption}</p>
        ) : null}
        <button
          aria-label="Previous"
          onClick={() => setI(Math.max(0, i - 1))}
          className="absolute inset-y-0 left-0 w-1/3"
        />
        <button
          aria-label="Next"
          onClick={() => (i < list.length - 1 ? setI(i + 1) : close())}
          className="absolute inset-y-0 right-0 w-2/3"
        />
      </div>
    </Dialog>
  );
}

/** "Your story" first, then people you follow with a story up (gradient ring = unseen). */
export function StoriesRow() {
  const { user } = useAuth();
  const rings = useQuery({ queryKey: ['stories'], queryFn: api.stories.rings });
  const [composing, setComposing] = useState(false);
  const [viewing, setViewing] = useState<StoryRing | null>(null);
  return (
    <>
      <div className="-mx-1 flex gap-4 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        <button
          onClick={() => setComposing(true)}
          className="flex w-16 shrink-0 flex-col items-center gap-2">
          <span className="relative">
            <RingAvatar user={user} seen size={62} />
            <span className="absolute -bottom-0.5 -right-0.5 flex size-5 items-center justify-center rounded-full border-2 border-background bg-foreground">
              <Plus className="size-3 text-background" strokeWidth={2.5} />
            </span>
          </span>
          <span className="text-[12px] text-muted-foreground">Your story</span>
        </button>
        {rings.data?.map((r) => (
          <button
            key={r.user.id}
            onClick={() => setViewing(r)}
            className="flex w-16 shrink-0 flex-col items-center gap-2 animate-fade-in">
            <RingAvatar user={r.user} seen={!r.hasUnseen} size={62} />
            <span className="w-full truncate text-center text-[12px] text-foreground/80">
              {r.user.displayName.split(' ')[0]}
            </span>
          </button>
        ))}
      </div>
      <StoryComposer open={composing} onClose={() => setComposing(false)} />
      <StoryViewer ring={viewing} onClose={() => setViewing(null)} />
    </>
  );
}
