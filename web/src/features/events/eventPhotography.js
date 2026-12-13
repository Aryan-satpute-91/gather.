import { API_BASE_URL } from '../../config/env.js';
import afterHours from '../../assets/events/after-hours-live-sessions.webp';
import concertFallback from '../../assets/events/after-hours.webp';
import cityLights from '../../assets/events/city-lights-10k-cover.webp';
import cityLightsFallback from '../../assets/events/city-lights-10k.webp';
import clayAndCabernet from '../../assets/events/clay-and-cabernet-cover.webp';
import clayAndCabernetFallback from '../../assets/events/clay-and-cabernet.webp';
import creativeSummit from '../../assets/events/future-built-creative-summit.webp';
import creativeSummitFallback from '../../assets/events/creative-summit.webp';
import designAssembly from '../../assets/events/design-assembly.webp';
import houseOfEchoes from '../../assets/events/house-of-echoes-cover.webp';
import houseOfEchoesFallback from '../../assets/events/house-of-echoes.webp';
import midnightAtTheMuseum from '../../assets/events/midnight-at-the-museum.webp';
import rooftopFilm from '../../assets/events/rooftop-film.webp';
import skylineJazz from '../../assets/events/skyline-jazz.webp';
import sundayListeningClub from '../../assets/events/sunday-listening-club.webp';
import sunroomSessions from '../../assets/events/sunroom-sessions.webp';
import wildflowerTable from '../../assets/events/wildflower-table.webp';

const DEMO_PHOTOS = new Map([
  ['GATH-001', afterHours],
  ['GATH-002', sundayListeningClub],
  ['GATH-003', midnightAtTheMuseum],
  ['GATH-004', wildflowerTable],
  ['GATH-005', sunroomSessions],
  ['GATH-006', creativeSummit],
  ['GATH-007', cityLights],
  ['GATH-008', houseOfEchoes],
  ['GATH-009', clayAndCabernet],
  ['GATH-010', skylineJazz],
  ['GATH-011', designAssembly],
  ['GATH-012', rooftopFilm],
]);

const CATEGORY_PHOTOS = new Map([
  ['concert', concertFallback],
  ['conference', creativeSummitFallback],
  ['sports', cityLightsFallback],
  ['theatre', houseOfEchoesFallback],
  ['workshop', clayAndCabernetFallback],
]);

export function eventPhoto(event) {
  if (event.imageKey && event.imageAccess) {
    return `${API_BASE_URL}/events/images/${encodeURIComponent(event.imageKey)}?access=${encodeURIComponent(event.imageAccess)}`;
  }
  return DEMO_PHOTOS.get(event.code) ?? CATEGORY_PHOTOS.get(event.category) ?? concertFallback;
}
