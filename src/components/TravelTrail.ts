import { Building2, MountainSnow, Trees, Waves, type IconNode } from 'lucide';
import type { Html } from 'effect/ui/html';
import { travelDate, type Terrain, type TravelStop } from '../../lib/travels.ts';
import { Mark } from '../../vendor/seedbed/Mark.ts';
import { Icon } from './Icon.ts';
import { RoadsideScene } from './RoadsideScene.ts';

const terrainIcons: Readonly<Record<Terrain, readonly [string, IconNode]>> = {
  mountain: ['mountain-snow', MountainSnow], coast: ['waves', Waves], trail: ['trees', Trees], city: ['building-2', Building2],
};

const Entry = <M>(h: Html.H<M>, stop: TravelStop, last: boolean) => {
  const [name, terrain] = terrainIcons[stop.terrain ?? 'trail'];
  return h.li.key(stop.id).id(`travel-${stop.id}`).class('travel-entry').children(
    !last && h.svg.class('travel-route').attrs({ viewBox: '0 0 56 120', preserveAspectRatio: 'none', fill: 'none', 'aria-hidden': 'true' })
      .children(h.path.class('route-line').attrs({ 'vector-effect': 'non-scaling-stroke', d: 'M28 0C-2 37 58 81 28 120' })),
    h.span.class('travel-waypoint').attr('aria-hidden', 'true').children(h.span.class('waypoint-dot'), Mark(h, 28)),
    h.article.class('diary-page').attr('aria-labelledby', `travel-title-${stop.id}`).children(
      h.time.class('diary-date').attr('datetime', stop.date).children(travelDate(stop.date)),
      h.div.class('diary-content').children(
        h.header.class('diary-heading').children(
          Icon(h, name, terrain, { size: 19, strokeWidth: 1.1 }),
          h.div(h.h3.id(`travel-title-${stop.id}`).children(stop.place), stop.region !== undefined && h.p.class('travel-region').children(stop.region)),
        ),
        stop.note !== undefined && h.p.class('diary-note').children(stop.note),
        (stop.photos?.length ?? 0) > 0 && h.div.class('travel-photos').attrs({ role: 'region', 'aria-label': `Photos from ${stop.place}`, tabindex: '0' }).children(
          (stop.photos ?? []).map(photo => h.figure.key(photo.src).children(
            h.img.attrs({ src: photo.src, alt: photo.alt, width: '960', height: '640', loading: 'lazy', decoding: 'async' }),
            photo.caption !== undefined && h.figcaption(photo.caption),
          )),
        ),
      ),
    ),
  );
};

/** The legacy roadside diary: rendered only as an unpublished test fixture. */
export const TravelTrail = <M>(h: Html.H<M>, stops: ReadonlyArray<TravelStop>) =>
  stops.length === 0 ? null : h.section.id('travels').class('content-section travel-section has-travels').attr('aria-labelledby', 'travels-title').children(
    h.h2.id('travels-title').children('travels'),
    RoadsideScene(h),
    h.ol.class('travel-trail').attrs({ role: 'list', 'aria-label': 'Travel diary, newest first' })
      .children(stops.map((stop, index) => Entry(h, stop, index === stops.length - 1))),
  );
