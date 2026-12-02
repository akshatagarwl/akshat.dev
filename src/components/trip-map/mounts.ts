import { Effect, Queue, Schema, Stream } from 'effect';
import { Mount } from 'effect/ui';

const listen = <K extends keyof HTMLElementEventMap>(node: HTMLElement, name: K, listener: (event: HTMLElementEventMap[K]) => void) =>
  Effect.acquireRelease(
    Effect.sync(() => node.addEventListener(name, listener)),
    () => Effect.sync(() => node.removeEventListener(name, listener)),
  );

/** Resolves once the map region is near the viewport, so tiles load only for maps someone scrolls to. */
export const ObserveVisibility = Mount.make('ObserveVisibility', {}, (node: HTMLElement) =>
  Effect.callback<boolean>(resume => {
    if (typeof IntersectionObserver === 'undefined') return Effect.void;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); resume(Effect.succeed(true)); }
    }, { rootMargin: '150px' });
    observer.observe(node);
    return Effect.sync(() => observer.disconnect());
  }));

const cards = (strip: HTMLElement) => [...strip.querySelectorAll<HTMLElement>('[data-media-id]')];

/** The polaroid strip: centres a revealed card, and reports the card a touch swipe settles on. */
export const FollowStrip = Mount.makeStream(
  'FollowStrip',
  { args: { reveal: Schema.NullOr(Schema.String), reveals: Schema.Number } },
  (strip: HTMLElement, args, changes) => Stream.callback<string>(queue => Effect.gen(function* () {
    let swiping = false;
    let reveals = args.reveals;
    yield* listen(strip, 'touchstart', () => { swiping = true; });
    yield* listen(strip, 'scrollend', () => {
      if (!swiping) return;
      swiping = false;
      const center = strip.scrollLeft + strip.clientWidth / 2;
      const distance = (card: HTMLElement) => Math.abs(card.offsetLeft + card.offsetWidth / 2 - center);
      const nearest = cards(strip).toSorted((first, second) => distance(first) - distance(second))[0]?.dataset['mediaId'];
      if (nearest !== undefined) Queue.offerUnsafe(queue, nearest);
    });
    yield* Stream.runForEach(changes, next => Effect.sync(() => {
      if (next.reveals === reveals) return;
      reveals = next.reveals;
      const card = cards(strip).find(candidate => candidate.dataset['mediaId'] === next.reveal);
      if (card) strip.scrollTo({ left: card.offsetLeft - (strip.clientWidth - card.offsetWidth) / 2 });
    })).pipe(Effect.forkScoped);
  })),
);

export const Playback = Schema.Union([
  Schema.TaggedStruct('Progressed', { time: Schema.Number }),
  Schema.TaggedStruct('Failed', {}),
]);
export type Playback = typeof Playback.Type;

/** Follows the browser's own video playback: time for the recorded GPS marker, and decode failures. */
export const FollowPlayback = Mount.makeStream('FollowPlayback', {}, (video: HTMLVideoElement) =>
  Stream.callback<Playback>(queue => Effect.gen(function* () {
    const progressed = () => { Queue.offerUnsafe(queue, { _tag: 'Progressed', time: video.currentTime }); };
    yield* listen(video, 'timeupdate', progressed);
    yield* listen(video, 'seeking', progressed);
    yield* listen(video, 'error', () => { Queue.offerUnsafe(queue, { _tag: 'Failed' }); });
    yield* listen(video, 'loadedmetadata', () => {
      if (video.videoWidth !== 0) return;
      video.pause();
      Queue.offerUnsafe(queue, { _tag: 'Failed' });
    });
    // Closing the player stops playback and drops the buffered source, as the browser's own controls never do.
    yield* Effect.addFinalizer(() => Effect.sync(() => {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }));
  })));
