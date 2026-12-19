// Reusable API-driven media gallery.
//
// Every card is a normalised link-only record returned by a provider adapter.
// The gallery never holds a game name, screenshot URL or trailer URL of its own
// and shows an explicit unavailable state when no connected provider supplies
// media. Images are linked from their source hosts, never copied.

import { el } from '../broadcast/dom.js';
import { mediaService } from '../../services/gaming/media-service.js';
import { badge, button } from './dom.js';

function setImage(img, url, onFail) {
  img.loading = 'lazy';
  img.decoding = 'async';
  img.referrerPolicy = 'no-referrer';
  img.addEventListener('error', () => {
    img.hidden = true;
    onFail?.();
  }, { once: true });
  img.src = url;
}

function providerStatusList(providers = [], errors = []) {
  const list = el('ul', 'gmedia-provider-status');
  for (const provider of providers) {
    const item = el('li', 'gmedia-provider');
    const health = provider.health?.status === 'ok' ? 'API reachable'
      : provider.health?.status === 'down' ? 'API unavailable'
        : provider.health?.status === 'degraded' ? 'API degraded'
          : provider.health?.status === 'unknown' ? 'not checked'
            : provider.configured ? 'configured' : 'requires credentials';
    item.dataset.status = provider.health?.status ?? (provider.configured ? 'ready' : 'missing-credentials');
    item.append(
      el('strong', '', provider.label ?? provider.id),
      el('small', '', provider.configured ? health : 'credentials not configured'),
    );
    list.append(item);
  }
  for (const error of errors) {
    const item = el('li', 'gmedia-provider gmedia-provider--error');
    item.dataset.status = error.code ?? 'error';
    item.append(el('strong', '', error.providerId ?? 'provider'), el('small', '', error.message ?? ''));
    list.append(item);
  }
  return list;
}

export function createMediaGallery(gameId, { providerId = null, onLoaded = null } = {}) {
  let destroyed = false;
  let selectedId = null;

  const root = el('section', 'gmedia');
  root.dataset.game = gameId == null ? '' : String(gameId);
  const loading = el('div', 'gmedia-loading');
  loading.append(el('span', 'gi-eyebrow', 'REAL GAME MEDIA'), el('strong', '', 'Loading media from connected providers…'));
  root.append(loading);

  function renderUnavailable(data) {
    root.replaceChildren();
    root.dataset.available = 'false';
    const head = el('div', 'gi-panel-head gmedia-head');
    const copy = el('div', 'gmedia-head-copy');
    copy.append(el('h3', '', 'Real game media'), el('small', 'gmedia-tagline', 'Screenshots, video references and provider status'));
    head.append(copy, el('span', 'gi-count', 'UNAVAILABLE'));
    const empty = el('div', 'gmedia-unavailable');
    empty.append(
      el('strong', '', data.label ?? 'Data currently unavailable from connected providers.'),
      el('span', '', data.message ?? ''),
    );
    root.append(head, empty);
    if ((data.providers ?? []).length || (data.errors ?? []).length) {
      root.append(providerStatusList(data.providers, data.errors));
    }
    const sources = data.sources ?? [];
    if (sources.length) root.append(sourceLine(sources));
    root.append(el('p', 'gmedia-note', 'No artwork or media is substituted for missing data. Connect a provider or configure a game target to load real media.'));
  }

  function sourceLine(sources) {
    const sourceWrap = el('div', 'gmedia-sources');
    sourceWrap.append(el('span', 'gi-eyebrow', 'MEDIA SOURCES'));
    const sourceList = el('div', 'gmedia-source-list');
    for (const source of sources) {
      const link = el('a', 'gmedia-source', source.label);
      link.href = source.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const tip = el('small', '', `${source.kind} · ${source.licence} · accessed ${source.accessed}`);
      const wrap = el('span', 'gmedia-source-wrap');
      wrap.append(link, tip);
      sourceList.append(wrap);
    }
    sourceWrap.append(sourceList);
    return sourceWrap;
  }

  function render(data) {
    if (destroyed) return;
    if (onLoaded) onLoaded(data);
    const items = data.items ?? [];
    if (!data.available || !items.length) {
      renderUnavailable({
        ...data,
        label: data.available ? 'No media returned by the connected provider.' : data.label,
      });
      return;
    }
    const identity = data.identity;
    const summary = data.summary;
    const sources = data.sources ?? [];
    root.replaceChildren();
    root.dataset.available = 'true';
    root.dataset.provider = data.providerId ?? '';
    if (identity?.palette) {
      root.style.setProperty('--gmedia-bg', identity.palette.bg);
      root.style.setProperty('--gmedia-accent', identity.palette.accent);
      root.style.setProperty('--gmedia-ink', identity.palette.ink);
    }

    const head = el('div', 'gi-panel-head gmedia-head');
    const headCopy = el('div', 'gmedia-head-copy');
    headCopy.append(
      el('h3', '', 'Real game media'),
      el('small', 'gmedia-tagline', identity ? `${identity.mark} · ${identity.tagline}` : 'Provider-supplied screenshots and video references'),
    );
    head.append(headCopy, el('span', 'gi-count', 'LINKED · NOT COPIED'));
    root.append(head);

    const meta = el('div', 'gmedia-meta');
    meta.append(
      badge(`${summary.screenshots} SCREENSHOTS`, 'good'),
      badge(`${summary.videos} VIDEO REFS`, 'accent'),
      ...(summary.artwork ? [badge(`${summary.artwork} ARTWORK`, '')] : []),
      badge(`${summary.providerVerified}/${summary.total} FROM PROVIDERS`, 'good'),
    );
    root.append(meta);

    const stage = el('div', 'gmedia-stage');
    const stageMedia = el('div', 'gmedia-stage-media');
    const stageCaption = el('div', 'gmedia-stage-copy');
    const stageTitle = el('strong', 'gmedia-stage-title', '');
    const stageType = el('span', 'gmedia-type', '');
    const stageAttribution = el('small', 'gmedia-attribution', '');
    const stageLicence = el('small', 'gmedia-licence', '');
    const stageVerify = el('small', 'gmedia-verify', '');
    const stageLinks = el('div', 'gmedia-links');
    stageCaption.append(stageTitle, stageType, stageAttribution, stageLicence, stageVerify, stageLinks);
    stage.append(stageMedia, stageCaption);
    root.append(stage);

    selectedId = selectedId && items.some((item) => item.id === selectedId) ? selectedId : (items[0]?.id ?? null);

    function renderStage() {
      const item = items.find((entry) => entry.id === selectedId) ?? items[0];
      if (!item) return;
      stageMedia.replaceChildren();
      stageMedia.dataset.mediaType = item.type;
      stageMedia.dataset.mediaClass = item.mediaClass;
      const fallback = el('span', 'gmedia-stage-fallback', 'This image did not load from its host. Use “Open source page” to see it at the source.');
      fallback.hidden = true;
      if (item.imageUrl && (item.type === 'screenshot' || item.type === 'artwork' || item.type === 'news')) {
        const img = el('img', 'gmedia-stage-img');
        img.alt = item.title;
        setImage(img, item.imageUrl, () => { fallback.hidden = false; });
        stageMedia.append(img, fallback);
      } else if (item.thumbnailUrl) {
        const img = el('img', 'gmedia-stage-img');
        img.alt = item.title;
        setImage(img, item.thumbnailUrl, () => { fallback.hidden = false; });
        stageMedia.append(img, fallback);
      } else {
        fallback.hidden = false;
        fallback.textContent = item.type === 'video'
          ? 'Video reference — it opens on the provider page; no frame is embedded here.'
          : 'No still image is provided for this entry.';
        stageMedia.append(fallback);
      }
      const classLabel = {
        'gameplay-screenshot': 'GAMEPLAY SCREENSHOT',
        'gameplay-video': 'GAMEPLAY VIDEO',
        'store-screenshot': 'STORE / PROVIDER SCREENSHOT',
        'official-promo': 'OFFICIAL PROMO · NOT RAW GAMEPLAY',
        'official-feature': 'OFFICIAL FEATURE · NOT RAW GAMEPLAY',
        'official-artwork': 'OFFICIAL ARTWORK',
        channel: 'OFFICIAL CHANNEL',
        news: 'NEWS',
      }[item.mediaClass] ?? item.mediaClass;
      stageTitle.textContent = item.title;
      stageType.textContent = `${classLabel} · ${item.type.toUpperCase()} · ${item.platform}${item.mission ? ` · mission: ${item.mission}` : ''}${item.timestamp ? ` · ${item.timestamp}` : ''}${item.resolution ? ` · ${item.resolution}` : ''}`;
      stageAttribution.textContent = `Attribution: ${item.attribution}`;
      stageLicence.textContent = `Licence: ${item.licence}`;
      stageVerify.textContent = `Verification: ${item.verification?.status ?? 'provider'} · ${item.verification?.method ?? ''} · ${item.verification?.checkedAt ?? ''}`;
      stageLinks.replaceChildren();
      const page = el('a', 'gmedia-link', item.type === 'video' ? 'Open video reference' : 'Open source page');
      page.href = item.pageUrl;
      page.target = '_blank';
      page.rel = 'noopener noreferrer';
      stageLinks.append(page);
      if (item.sourceUrl && item.sourceUrl !== item.pageUrl) {
        const sourceLink = el('a', 'gmedia-link gmedia-link--quiet', 'Open verification source');
        sourceLink.href = item.sourceUrl;
        sourceLink.target = '_blank';
        sourceLink.rel = 'noopener noreferrer';
        stageLinks.append(sourceLink);
      }
      if (item.note) stageLinks.append(el('small', 'gmedia-stage-note', item.note));
    }

    const strip = el('div', 'gmedia-strip');
    const cards = new Map();
    for (const item of items) {
      const card = button('', 'gmedia-card');
      card.dataset.mediaId = item.id;
      card.dataset.mediaType = item.type;
      card.dataset.mediaClass = item.mediaClass;
      card.dataset.verified = item.verification?.status ?? 'unknown';
      card.title = `${item.title} — ${item.attribution} ${item.licence}`;
      const thumb = el('span', 'gmedia-thumb');
      const fallback = el('span', 'gmedia-fallback', item.type === 'video' || item.type === 'channel' ? 'Video reference' : 'Image link');
      fallback.hidden = true;
      const url = item.thumbnailUrl || item.imageUrl;
      if (url) {
        const img = el('img', 'gmedia-img');
        img.alt = item.title;
        setImage(img, url, () => { fallback.hidden = false; thumb.classList.add('is-failed'); });
        thumb.append(img, fallback);
      } else {
        fallback.hidden = false;
        thumb.append(el('span', 'gmedia-mediaglyph', item.type === 'channel' ? '▶ CHANNEL' : '▶ VIDEO'));
      }
      const copy = el('span', 'gmedia-card-copy');
      copy.append(
        el('strong', '', item.title),
        el('small', '', `${item.mediaClass.toUpperCase()} · ${item.platform} · ${item.verification?.status ?? 'provider'}`),
      );
      card.append(thumb, copy);
      if (item.type === 'screenshot' || item.type === 'artwork' || item.type === 'news') {
        card.addEventListener('click', () => {
          selectedId = item.id;
          renderStage();
          renderCards();
        });
      } else {
        card.addEventListener('click', () => {
          window.open(item.pageUrl, '_blank', 'noopener,noreferrer');
        });
      }
      strip.append(card);
      cards.set(item.id, card);
    }
    root.append(strip);

    function renderCards() {
      for (const [id, card] of cards) {
        const on = id === selectedId;
        card.classList.toggle('is-selected', on);
        card.setAttribute('aria-pressed', String(on));
      }
    }

    if (sources.length) root.append(sourceLine(sources));
    root.append(el('p', 'gmedia-note', 'Screenshots and video references are served from their source hosts and linked here, not copied into this project. If an image cannot load, the card says so and keeps the source link. Video references open on the source page — no trailer is embedded.'));

    renderStage();
    renderCards();
  }

  const promise = mediaService.load(gameId, { providerId }).then((data) => {
    if (destroyed) return data;
    render(data);
    return data;
  }).catch((error) => {
    if (destroyed) return null;
    renderUnavailable({
      label: 'Data currently unavailable from connected providers.',
      message: error?.message ?? '',
      providers: [],
      errors: [{ code: error?.code ?? 'API_ERROR', message: error?.message ?? '' }],
    });
    return null;
  });

  return {
    root,
    ready: promise,
    reload: () => mediaService.load(gameId, { providerId }).then(render),
    destroy() {
      destroyed = true;
      root.remove();
    },
  };
}
