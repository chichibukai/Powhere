import { store } from './utils.js';

export const S = {
  events: [], dates: [], day: null, sel: null, live: true, zoom: 1, hasToday: true,
  updated: 0, stale: false,
  crowd: {}, crowdList: [], crowdNow: 0, crowdAt: 0, crowdWindow: 480, crowdErr: false,
  mine: store.get('mine'),
};

export const paths = {};

export const view = { status: {} };
