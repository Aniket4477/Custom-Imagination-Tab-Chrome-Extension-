/* Google-style top-right bar with authentic local SVG icons, profile avatar, and customizable popovers */
(() => {
  'use strict';

  const { media } = window.NT;
  const { clampNumber, ACCOUNT_COLORS } = window.NT.config;

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function svgEl(tag, attrs = {}, children = []) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
    children.forEach((child) => el.appendChild(child));
    return el;
  }

  function makeLinearGrad(id, stops, x1 = '0%', y1 = '0%', x2 = '100%', y2 = '100%') {
    const g = svgEl('linearGradient', { id, x1, y1, x2, y2 });
    stops.forEach(([offset, color]) => {
      g.appendChild(svgEl('stop', { offset, 'stop-color': color }));
    });
    return g;
  }

  /* ---------- Authentic multi-colour inline Google SVG icons ---------- */
  function createAppSvg(id) {
    const s = (children, vb = '0 0 48 48') =>
      svgEl('svg', { viewBox: vb, width: '36', height: '36', 'aria-hidden': 'true' }, children);

    switch (id) {
      case 'drive':
        return s([
          svgEl('path', { d: 'M17.5 8h13l12.5 21.5H30L17.5 8z', fill: '#fbbc04' }),
          svgEl('path', { d: 'M5 29.5L17.5 8l6.5 11.2L11.5 40.7 5 29.5z', fill: '#0f9d58' }),
          svgEl('path', { d: 'M11.5 40.7l6.5-11.2h25l-6.5 11.2h-25z', fill: '#4285f4' }),
          svgEl('path', { d: 'M30 29.5l-6-10.3L30.5 8l12.5 21.5H30z', fill: '#ea4335', opacity: '0.12' }),
        ]);

      case 'business':
        return s([
          svgEl('rect', { x: '8', y: '20', width: '32', height: '20', rx: '3', fill: '#4285f4' }),
          svgEl('path', { d: 'M6 19l3.5-9h29l3.5 9c0 3.2-2.6 5.5-5.5 5.5S31 22.2 31 19c0 3.2-2.6 5.5-5.5 5.5S20 22.2 20 19c0 3.2-2.6 5.5-5.5 5.5S9 22.2 9 19H6z', fill: '#7baaf7' }),
          svgEl('path', { d: 'M9.5 10h9.5l-1 9c0 3-2 5-4.5 5S9 22 9 19l.5-9z', fill: '#3367d6' }),
          svgEl('path', { d: 'M29 10h9.5l.5 9c0 3-2 5-4.5 5S30 22 30 19l-1-9z', fill: '#5e97f6' }),
          svgEl('text', { x: '29.5', y: '36', fill: '#ffffff', 'font-size': '13', 'font-weight': '700', 'font-family': 'Segoe UI, Arial, sans-serif', 'text-anchor': 'middle' }),
        ]).cloneNode(true);

      case 'gmail':
        return s([
          svgEl('path', { d: 'M7 15v21a3 3 0 0 0 3 3h5V22.5L7 16.5V15z', fill: '#4285f4' }),
          svgEl('path', { d: 'M41 15v21a3 3 0 0 1-3 3h-5V22.5l8-6V15z', fill: '#34a853' }),
          svgEl('path', { d: 'M33 11.5v11L24 29l-9-6.5v-11l9 6.5 9-6.5z', fill: '#ea4335' }),
          svgEl('path', { d: 'M7 14.2a3.5 3.5 0 0 1 5.6-2.8L15 13.2v9.3l-8-5.8v-2.5z', fill: '#c5221f' }),
          svgEl('path', { d: 'M41 14.2a3.5 3.5 0 0 0-5.6-2.8L33 13.2v9.3l8-5.8v-2.5z', fill: '#fbbc04' }),
        ]);

      case 'youtube':
        return s([
          svgEl('rect', { x: '4', y: '10', width: '40', height: '28', rx: '9', fill: '#ff0000' }),
          svgEl('polygon', { points: '20,18 32,24 20,30', fill: '#ffffff' }),
        ]);

      case 'gemini': {
        const defs = svgEl('defs', {}, [
          makeLinearGrad('nt-gem-grad', [
            ['0%', '#4285f4'],
            ['35%', '#00bcd4'],
            ['68%', '#34a853'],
            ['100%', '#fbbc04'],
          ], '0%', '0%', '100%', '100%'),
        ]);
        return s([
          defs,
          svgEl('path', {
            d: 'M24 4c0 11 9 20 20 20-11 0-20 9-20 20 0-11-9-20-20-20 11 0 20-9 20-20z',
            fill: 'url(#nt-gem-grad)',
          }),
        ]);
      }

      case 'maps': {
        const defs = svgEl('defs', {}, [
          makeLinearGrad('nt-maps-grad', [
            ['0%', '#ea4335'],
            ['38%', '#fbbc04'],
            ['68%', '#34a853'],
            ['100%', '#4285f4'],
          ], '0%', '0%', '0%', '100%'),
        ]);
        return s([
          defs,
          svgEl('path', {
            d: 'M24 4C15.7 4 9 10.6 9 18.8 9 29.8 24 44 24 44s15-14.2 15-25.2C39 10.6 32.3 4 24 4z',
            fill: 'url(#nt-maps-grad)',
          }),
          svgEl('circle', { cx: '24', cy: '19', r: '6.5', fill: '#202124' }),
        ]);
      }

      case 'search':
        return createGoogleGLogo(34);

      case 'calendar':
        return s([
          svgEl('rect', { x: '7', y: '7', width: '34', height: '34', rx: '8', fill: '#4285f4' }),
          svgEl('path', { d: 'M7 15a8 8 0 0 1 8-8h18a8 8 0 0 1 8 8v3H7v-3z', fill: '#1967d2' }),
          svgEl('rect', { x: '11', y: '13', width: '26', height: '24', rx: '4', fill: '#4285f4' }),
          (() => {
            const t = svgEl('text', {
              x: '24',
              y: '31.5',
              fill: '#ffffff',
              'font-size': '18',
              'font-weight': '700',
              'font-family': 'Segoe UI, Arial, sans-serif',
              'text-anchor': 'middle',
            });
            t.textContent = '31';
            return t;
          })(),
        ]);

      case 'news':
        return s([
          svgEl('rect', { x: '7', y: '9', width: '22', height: '18', rx: '2', fill: '#34a853', transform: 'rotate(-10 18 18)' }),
          svgEl('rect', { x: '19', y: '9', width: '22', height: '18', rx: '2', fill: '#ea4335', transform: 'rotate(10 30 18)' }),
          svgEl('rect', { x: '13', y: '7', width: '22', height: '14', rx: '2', fill: '#fbbc04' }),
          svgEl('rect', { x: '9', y: '16', width: '30', height: '24', rx: '3', fill: '#4285f4' }),
          (() => {
            const t = svgEl('text', {
              x: '18',
              y: '33',
              fill: '#ffffff',
              'font-size': '14',
              'font-weight': '700',
              'font-family': 'Segoe UI, Arial, sans-serif',
              'text-anchor': 'middle',
            });
            t.textContent = 'G';
            return t;
          })(),
          svgEl('rect', { x: '26', y: '23', width: '8', height: '2.6', rx: '1.3', fill: '#ffffff' }),
          svgEl('rect', { x: '26', y: '28', width: '8', height: '2.6', rx: '1.3', fill: '#ffffff' }),
          svgEl('rect', { x: '26', y: '33', width: '8', height: '2.6', rx: '1.3', fill: '#ffffff' }),
        ]);

      case 'photos':
        return s([
          svgEl('path', { d: 'M24 24V7a8.5 8.5 0 0 1 8.5 8.5A8.5 8.5 0 0 1 24 24z', fill: '#fbbc04' }),
          svgEl('path', { d: 'M24 24h17a8.5 8.5 0 0 1-8.5 8.5A8.5 8.5 0 0 1 24 24z', fill: '#ea4335' }),
          svgEl('path', { d: 'M24 24v17a8.5 8.5 0 0 1-8.5-8.5A8.5 8.5 0 0 1 24 24z', fill: '#4285f4' }),
          svgEl('path', { d: 'M24 24H7a8.5 8.5 0 0 1 8.5-8.5A8.5 8.5 0 0 1 24 24z', fill: '#34a853' }),
        ]);

      case 'meet':
        return s([
          svgEl('rect', { x: '6', y: '11', width: '27', height: '26', rx: '6', fill: '#fbbc04' }),
          svgEl('polygon', { points: '33,19 43,12 43,36 33,29', fill: '#f9ab00' }),
          svgEl('circle', { cx: '13', cy: '30', r: '3', fill: '#ffffff' }),
        ]);

      case 'translate':
        return s([
          svgEl('rect', { x: '18', y: '15', width: '24', height: '24', rx: '5', fill: '#d2e3fc' }),
          svgEl('rect', { x: '6', y: '9', width: '24', height: '24', rx: '5', fill: '#4285f4' }),
          (() => {
            const t = svgEl('text', {
              x: '18',
              y: '26',
              fill: '#ffffff',
              'font-size': '15',
              'font-weight': '700',
              'font-family': 'Segoe UI, Arial, sans-serif',
              'text-anchor': 'middle',
            });
            t.textContent = 'G';
            return t;
          })(),
          (() => {
            const t = svgEl('text', {
              x: '31',
              y: '32',
              fill: '#1a73e8',
              'font-size': '14',
              'font-weight': '700',
              'font-family': 'Segoe UI, Arial, sans-serif',
              'text-anchor': 'middle',
            });
            t.textContent = '文';
            return t;
          })(),
        ]);

      case 'vids': {
        const defs = svgEl('defs', {}, [
          makeLinearGrad('nt-vids-grad', [['0%', '#a78bfa'], ['100%', '#6366f1']]),
        ]);
        return s([
          defs,
          svgEl('rect', { x: '6', y: '12', width: '10', height: '24', rx: '4', fill: '#c4b5fd' }),
          svgEl('rect', { x: '12', y: '9', width: '30', height: '30', rx: '7', fill: 'url(#nt-vids-grad)' }),
          svgEl('polygon', { points: '23,17 34,24 23,31', fill: '#ffffff' }),
        ]);
      }

      case 'sheets': {
        const defs = svgEl('defs', {}, [
          makeLinearGrad('nt-sheets-grad', [['0%', '#34a853'], ['100%', '#0f9d58']]),
        ]);
        return s([
          defs,
          svgEl('rect', { x: '7', y: '11', width: '34', height: '26', rx: '6', fill: 'url(#nt-sheets-grad)' }),
          svgEl('rect', { x: '13', y: '19', width: '22', height: '3', rx: '1.5', fill: '#ffffff' }),
          svgEl('rect', { x: '19', y: '15', width: '3', height: '18', rx: '1.5', fill: '#ffffff' }),
        ]);
      }

      case 'docs':
        return s([
          svgEl('rect', { x: '10', y: '6', width: '28', height: '36', rx: '5', fill: '#4285f4' }),
          svgEl('rect', { x: '16', y: '16', width: '16', height: '3', rx: '1.5', fill: '#ffffff' }),
          svgEl('rect', { x: '16', y: '23', width: '16', height: '3', rx: '1.5', fill: '#ffffff' }),
          svgEl('rect', { x: '16', y: '30', width: '11', height: '3', rx: '1.5', fill: '#ffffff' }),
        ]);

      case 'slides':
        return s([
          svgEl('rect', { x: '7', y: '10', width: '34', height: '28', rx: '5', fill: '#fbbc04' }),
          svgEl('rect', { x: '13', y: '16', width: '22', height: '16', rx: '2', fill: '#fef3c7' }),
        ]);

      case 'keep':
        return s([
          svgEl('rect', { x: '9', y: '6', width: '30', height: '36', rx: '5', fill: '#fbbc04' }),
          svgEl('circle', { cx: '24', cy: '21', r: '7', fill: '#ffffff' }),
          svgEl('rect', { x: '20', y: '29', width: '8', height: '5', rx: '1.5', fill: '#ffffff' }),
        ]);

      case 'play':
        return s([
          svgEl('path', { d: 'M10 8l20 16-20 16a2 2 0 0 1-1-1.7V9.7A2 2 0 0 1 10 8z', fill: '#4285f4' }),
          svgEl('path', { d: 'M10 8l28 15c1 .6 1 1.4 0 2l-8 5-20-22z', fill: '#34a853' }),
          svgEl('path', { d: 'M30 24l8-5c1 .6 1 1.4 0 2l-8 3z', fill: '#fbbc04' }),
          svgEl('path', { d: 'M10 40l20-16 8 5-28 11z', fill: '#ea4335' }),
        ]);

      case 'forms':
        return s([
          svgEl('rect', { x: '10', y: '6', width: '28', height: '36', rx: '5', fill: '#7248b9' }),
          svgEl('circle', { cx: '17', cy: '17', r: '2.2', fill: '#ffffff' }),
          svgEl('rect', { x: '22', y: '15.5', width: '11', height: '3', rx: '1.5', fill: '#ffffff' }),
          svgEl('circle', { cx: '17', cy: '24', r: '2.2', fill: '#ffffff' }),
          svgEl('rect', { x: '22', y: '22.5', width: '11', height: '3', rx: '1.5', fill: '#ffffff' }),
          svgEl('circle', { cx: '17', cy: '31', r: '2.2', fill: '#ffffff' }),
          svgEl('rect', { x: '22', y: '29.5', width: '11', height: '3', rx: '1.5', fill: '#ffffff' }),
        ]);

      case 'chat':
        return s([
          svgEl('rect', { x: '7', y: '10', width: '34', height: '24', rx: '6', fill: '#00ac47' }),
          svgEl('polygon', { points: '14,33 14,41 24,33', fill: '#00ac47' }),
          svgEl('rect', { x: '14', y: '18', width: '20', height: '3', rx: '1.5', fill: '#ffffff' }),
          svgEl('rect', { x: '14', y: '24', width: '14', height: '3', rx: '1.5', fill: '#ffffff' }),
        ]);

      case 'contacts':
        return s([
          svgEl('rect', { x: '8', y: '6', width: '32', height: '36', rx: '6', fill: '#1a73e8' }),
          svgEl('circle', { cx: '24', cy: '19', r: '5.5', fill: '#ffffff' }),
          svgEl('path', { d: 'M14 33c0-5 4.5-8 10-8s10 3 10 8v1H14v-1z', fill: '#ffffff' }),
        ]);

      default:
        return createGoogleGLogo(32);
    }
  }

  function createGoogleGLogo(size = 20) {
    return svgEl('svg', { viewBox: '0 0 48 48', width: String(size), height: String(size), 'aria-hidden': 'true' }, [
      svgEl('path', {
        d: 'M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.4-.4-3.5z',
        fill: '#fbbc05',
      }),
      svgEl('path', {
        d: 'M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z',
        fill: '#ea4335',
      }),
      svgEl('path', {
        d: 'M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z',
        fill: '#34a853',
      }),
      svgEl('path', {
        d: 'M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.2 4.2-4.1 5.6l6.2 5.2C40.9 35.6 44 30.2 44 24c0-1.2-.1-2.4-.4-3.5z',
        fill: '#4285f4',
      }),
    ]);
  }

  // Exact Business Profile G text fix
  function createBusinessSvg() {
    const svg = svgEl('svg', { viewBox: '0 0 48 48', width: '36', height: '36', 'aria-hidden': 'true' }, [
      svgEl('rect', { x: '8', y: '20', width: '32', height: '20', rx: '3', fill: '#4285f4' }),
      svgEl('path', { d: 'M6 19l3.5-9h29l3.5 9c0 3.2-2.6 5.5-5.5 5.5S31 22.2 31 19c0 3.2-2.6 5.5-5.5 5.5S20 22.2 20 19c0 3.2-2.6 5.5-5.5 5.5S9 22.2 9 19H6z', fill: '#7baaf7' }),
      svgEl('path', { d: 'M9.5 10h9.5l-1 9c0 3-2 5-4.5 5S9 22 9 19l.5-9z', fill: '#3367d6' }),
      svgEl('path', { d: 'M29 10h9.5l.5 9c0 3-2 5-4.5 5S30 22 30 19l-1-9z', fill: '#5e97f6' }),
    ]);
    const g = svgEl('text', {
      x: '29',
      y: '36',
      fill: '#ffffff',
      'font-size': '14',
      'font-weight': '700',
      'font-family': 'Segoe UI, Arial, sans-serif',
      'text-anchor': 'middle',
    });
    g.textContent = 'G';
    svg.appendChild(g);
    return svg;
  }

  const FAVOURITE_APPS = [
    { id: 'account', name: 'Account', url: 'https://myaccount.google.com/' },
    { id: 'drive', name: 'Drive', url: 'https://drive.google.com/' },
    { id: 'business', name: 'Business Profile', url: 'https://business.google.com/' },
    { id: 'gmail', name: 'Gmail', url: 'https://mail.google.com/' },
    { id: 'youtube', name: 'YouTube', url: 'https://www.youtube.com/' },
    { id: 'gemini', name: 'Gemini', url: 'https://gemini.google.com/' },
    { id: 'maps', name: 'Maps', url: 'https://maps.google.com/' },
    { id: 'search', name: 'Search', url: 'https://www.google.com/' },
    { id: 'calendar', name: 'Calendar', url: 'https://calendar.google.com/' },
  ];

  const MORE_APPS = [
    { id: 'news', name: 'News', url: 'https://news.google.com/' },
    { id: 'photos', name: 'Photos', url: 'https://photos.google.com/' },
    { id: 'meet', name: 'Meet', url: 'https://meet.google.com/' },
    { id: 'translate', name: 'Translate', url: 'https://translate.google.com/' },
    { id: 'vids', name: 'Vids', url: 'https://docs.google.com/videos/' },
    { id: 'sheets', name: 'Sheets', url: 'https://docs.google.com/spreadsheets/' },
    { id: 'docs', name: 'Docs', url: 'https://docs.google.com/document/' },
    { id: 'slides', name: 'Slides', url: 'https://docs.google.com/presentation/' },
    { id: 'keep', name: 'Keep', url: 'https://keep.google.com/' },
    { id: 'play', name: 'Play', url: 'https://play.google.com/' },
    { id: 'chat', name: 'Chat', url: 'https://chat.google.com/' },
    { id: 'contacts', name: 'Contacts', url: 'https://contacts.google.com/' },
    { id: 'forms', name: 'Forms', url: 'https://docs.google.com/forms/' },
  ];

  let isEditModeFn = () => false;
  let getStateFn = () => null;
  let onSaveProfileFn = async () => {};
  let onShowToastFn = () => {};
  let openPopover = null; // null | 'apps' | 'profile'
  let profileLinksExpanded = true;
  let profileEditDialogOpen = false;

  function createSwitchSvg(size = 17) {
    return svgEl('svg', {
      viewBox: '0 0 24 24',
      width: String(size),
      height: String(size),
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    }, [
      svgEl('path', { d: 'M16 3l4 4-4 4' }),
      svgEl('path', { d: 'M20 7H4' }),
      svgEl('path', { d: 'M8 21l-4-4 4-4' }),
      svgEl('path', { d: 'M4 17h16' }),
    ]);
  }

  function createPlusSvg(size = 18) {
    return svgEl('svg', {
      viewBox: '0 0 24 24',
      width: String(size),
      height: String(size),
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'aria-hidden': 'true',
    }, [
      svgEl('line', { x1: '12', y1: '5', x2: '12', y2: '19' }),
      svgEl('line', { x1: '5', y1: '12', x2: '19', y2: '12' }),
    ]);
  }

  function createSignOutSvg(size = 18) {
    return svgEl('svg', {
      viewBox: '0 0 24 24',
      width: String(size),
      height: String(size),
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    }, [
      svgEl('path', { d: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4' }),
      svgEl('polyline', { points: '16 17 21 12 16 7' }),
      svgEl('line', { x1: '21', y1: '12', x2: '9', y2: '12' }),
    ]);
  }

  function createGeminiStarSvg(size = 18) {
    const defs = svgEl('defs', {}, [
      makeLinearGrad('nt-ai-plan-grad', [
        ['0%', '#4285f4'],
        ['42%', '#34a853'],
        ['72%', '#fbbc04'],
        ['100%', '#ea4335'],
      ], '0%', '0%', '100%', '100%'),
    ]);
    return svgEl('svg', { viewBox: '0 0 24 24', width: String(size), height: String(size), 'aria-hidden': 'true' }, [
      defs,
      svgEl('path', {
        d: 'M12 2c0 5.5 4.5 10 10 10-5.5 0-10 4.5-10 10 0-5.5-4.5-10-10-10 5.5 0 10-4.5 10-10z',
        fill: 'none',
        stroke: 'url(#nt-ai-plan-grad)',
        'stroke-width': '1.8',
        'stroke-linejoin': 'round',
      }),
    ]);
  }

  function hexToRgba(hex, opacityPct) {
    const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#28292c';
    const r = parseInt(clean.slice(1, 3), 16);
    const g = parseInt(clean.slice(3, 5), 16);
    const b = parseInt(clean.slice(5, 7), 16);
    const a = clampNumber(Number(opacityPct) / 100, 0, 1);
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
  }

  function applyPopoverStyles(settings) {
    const style = settings.popoverStyle || 'solid';
    const radius = `${settings.popoverRadius ?? 28}px`;
    const blur = `${settings.popoverBlur ?? 18}px`;

    let bg = 'transparent';
    let innerBg = 'rgba(0, 0, 0, 0.22)';
    if (style === 'solid') {
      bg = hexToRgba(settings.popoverColor || '#28292c', settings.popoverOpacity ?? 96);
      innerBg = 'rgba(15, 16, 18, 0.62)';
    } else if (style === 'glass') {
      bg = settings.popoverTintEnabled && Number(settings.popoverOpacity) > 0
        ? hexToRgba(settings.popoverColor || '#28292c', settings.popoverOpacity)
        : 'transparent';
      innerBg = 'rgba(255, 255, 255, 0.08)';
    } else {
      bg = 'transparent';
      innerBg = 'rgba(0, 0, 0, 0.14)';
    }

    const appsPop = document.getElementById('apps-popover');
    const profilePop = document.getElementById('profile-popover');

    [
      [appsPop, `${settings.appsPopoverWidth ?? 340}px`, `${settings.appsPopoverMaxHeight ?? 490}px`],
      [profilePop, `${settings.profilePopoverWidth ?? 348}px`, 'min(560px, calc(100vh - 32px))'],
    ].forEach(([pop, width, maxH]) => {
      if (!pop) return;
      pop.classList.remove('pop-style-glass', 'pop-style-solid', 'pop-style-clear');
      pop.classList.add(`pop-style-${style}`);
      pop.classList.toggle('has-border', Boolean(settings.popoverBorderVisible));
      pop.style.width = width;
      pop.style.maxHeight = maxH;
      pop.style.setProperty('--pop-bg', bg);
      pop.style.setProperty('--pop-inner-bg', innerBg);
      pop.style.setProperty('--pop-blur', blur);
      pop.style.setProperty('--pop-radius', radius);
    });

    if (openPopover && isEditModeFn()) {
      const openEl = openPopover === 'apps' ? appsPop : profilePop;
      if (openEl && !openEl.classList.contains('hidden')) {
        const vw = window.innerWidth || 1280;
        const popW = openEl.offsetWidth || 340;
        const left = Math.max(12, vw - 324 - popW - 16);
        openEl.style.left = `${Math.round(left)}px`;
      }
    }
  }

  function createNineDotsSvg() {
    const svg = svgEl('svg', { viewBox: '0 0 24 24', width: '22', height: '22', fill: 'currentColor', 'aria-hidden': 'true' });
    [5, 12, 19].forEach((cy) => {
      [5, 12, 19].forEach((cx) => {
        svg.appendChild(svgEl('circle', { cx: String(cx), cy: String(cy), r: '2' }));
      });
    });
    return svg;
  }

  function createUserSilhouetteSvg(size = 20) {
    return svgEl('svg', {
      viewBox: '0 0 24 24',
      width: String(size),
      height: String(size),
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    }, [
      svgEl('circle', { cx: '12', cy: '8.5', r: '3.5' }),
      svgEl('path', { d: 'M5 19.5c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5' }),
    ]);
  }

  function createPencilSvg(size = 15) {
    return svgEl('svg', {
      viewBox: '0 0 24 24',
      width: String(size),
      height: String(size),
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    }, [
      svgEl('path', { d: 'M12 20h9' }),
      svgEl('path', { d: 'M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z' }),
    ]);
  }

  function fillAvatarContent(container, settings, iconSize = 20) {
    container.textContent = '';
    const avatarUrl = media.getActiveAvatarUrl();
    if (avatarUrl) {
      container.style.background = '';
      const img = document.createElement('img');
      img.className = 'top-profile-avatar-img';
      img.src = avatarUrl;
      img.alt = settings.profileName || 'Google profile';
      container.appendChild(img);
      return;
    }
    container.style.background = settings.profileAvatarColor || '#384a6c';
    const name = String(settings.profileName || '').trim();
    if (name) {
      container.textContent = name.charAt(0).toUpperCase();
      return;
    }
    container.appendChild(createUserSilhouetteSvg(iconSize));
  }

  function positionPopoverNearAnchor(popover, anchor) {
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    const margin = 12;

    popover.style.left = '0px';
    popover.style.top = '0px';

    if (isEditModeFn()) {
      // During edit mode preview, position nicely to the left of the editor panel
      const panelW = 324;
      const popW = popover.offsetWidth || 340;
      const left = Math.max(margin, vw - panelW - popW - 16);
      popover.style.left = `${Math.round(left)}px`;
      popover.style.top = '58px';
      return;
    }

    const rect = anchor.getBoundingClientRect();
    const popW = popover.offsetWidth || 340;
    const popH = popover.offsetHeight || 360;

    let left = rect.right - popW;
    left = Math.min(vw - popW - margin, Math.max(margin, left));

    let top = rect.bottom + 10;
    if (top + popH > vh - margin && rect.top - popH - 10 >= margin) {
      top = rect.top - popH - 10;
    } else if (top + popH > vh - margin) {
      top = Math.max(margin, vh - popH - margin);
    }

    popover.style.left = `${Math.round(left)}px`;
    popover.style.top = `${Math.round(top)}px`;
  }

  function closePopovers() {
    openPopover = null;
    const appsPop = document.getElementById('apps-popover');
    const profilePop = document.getElementById('profile-popover');
    if (appsPop) appsPop.classList.add('hidden');
    if (profilePop) profilePop.classList.add('hidden');
    document.querySelectorAll('.top-apps-btn, .top-profile-btn').forEach((btn) => {
      btn.classList.remove('is-open');
      btn.setAttribute('aria-expanded', 'false');
    });
  }

  function makeAppTile(app, settings) {
    const tile = document.createElement('a');
    tile.className = 'app-tile';
    tile.href = app.url;
    tile.setAttribute('role', 'menuitem');
    tile.title = app.name;

    const iconWrap = document.createElement('span');
    iconWrap.className = 'app-tile-svg-wrap';
    if (app.id === 'account') {
      iconWrap.classList.add('is-account-avatar');
      fillAvatarContent(iconWrap, settings, 22);
    } else if (app.id === 'business') {
      iconWrap.appendChild(createBusinessSvg());
    } else {
      iconWrap.appendChild(createAppSvg(app.id));
    }

    const label = document.createElement('span');
    label.className = 'app-tile-label';
    label.textContent = app.name;

    tile.appendChild(iconWrap);
    tile.appendChild(label);
    return tile;
  }

  function buildAppsPopoverContent(pop, settings) {
    pop.textContent = '';

    const favCard = document.createElement('div');
    favCard.className = 'apps-fav-card';

    const favHeader = document.createElement('div');
    favHeader.className = 'apps-fav-header';

    const favTitle = document.createElement('span');
    favTitle.className = 'apps-fav-title';
    favTitle.textContent = 'Your favourites';

    const editBtn = document.createElement('a');
    editBtn.className = 'apps-fav-edit-btn';
    editBtn.href = 'https://myaccount.google.com/';
    editBtn.title = 'Open Google Account';
    editBtn.setAttribute('aria-label', 'Open Google Account');
    editBtn.appendChild(createPencilSvg(15));

    favHeader.appendChild(favTitle);
    favHeader.appendChild(editBtn);

    const favGrid = document.createElement('div');
    favGrid.className = 'apps-grid';
    FAVOURITE_APPS.forEach((app) => favGrid.appendChild(makeAppTile(app, settings)));

    favCard.appendChild(favHeader);
    favCard.appendChild(favGrid);
    pop.appendChild(favCard);

    const moreGrid = document.createElement('div');
    moreGrid.className = 'apps-grid apps-more-grid';
    MORE_APPS.forEach((app) => moreGrid.appendChild(makeAppTile(app, settings)));
    pop.appendChild(moreGrid);
  }

  function buildProfilePopoverContent(pop, settings) {
    pop.textContent = '';

    // Top-right close × button
    const topBar = document.createElement('div');
    topBar.className = 'profile-pop-topbar';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'profile-pop-close';
    closeBtn.setAttribute('aria-label', 'Close account menu');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', closePopovers);
    topBar.appendChild(closeBtn);
    pop.appendChild(topBar);

    // Main Google Account card
    const card = document.createElement('div');
    card.className = 'profile-main-card';

    const headRow = document.createElement('div');
    headRow.className = 'profile-head-row';

    const avatarWrap = document.createElement('div');
    avatarWrap.className = 'profile-avatar-wrap';

    const avatar = document.createElement('div');
    avatar.className = 'profile-card-avatar';
    fillAvatarContent(avatar, settings, 28);

    const avEditBtn = document.createElement('button');
    avEditBtn.type = 'button';
    avEditBtn.className = 'profile-avatar-edit-badge';
    avEditBtn.title = 'Edit name, Gmail, colour & photo';
    avEditBtn.setAttribute('aria-label', 'Edit profile');
    avEditBtn.appendChild(createPencilSvg(11));
    avEditBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      openProfileEditDialog();
    });

    avatarWrap.appendChild(avatar);
    avatarWrap.appendChild(avEditBtn);

    const info = document.createElement('div');
    info.className = 'profile-head-info';

    const nameEl = document.createElement('p');
    nameEl.className = 'profile-card-name';
    nameEl.textContent = settings.profileName?.trim() || 'Google Account';
    if (settings.profileTextColor) {
      nameEl.style.color = settings.profileTextColor;
    }
    info.appendChild(nameEl);

    const subEl = document.createElement('p');
    subEl.className = 'profile-card-email';
    subEl.textContent = settings.profileEmail?.trim() || 'Managed by Google';
    if (settings.profileTextColor) {
      subEl.style.color = settings.profileTextColor;
      subEl.style.opacity = '0.78';
    }
    info.appendChild(subEl);

    const collapseBtn = document.createElement('button');
    collapseBtn.type = 'button';
    collapseBtn.className = 'profile-collapse-btn';
    collapseBtn.setAttribute('aria-expanded', String(profileLinksExpanded));
    collapseBtn.setAttribute('aria-label', 'Toggle account actions');
    const chev = document.createElement('span');
    chev.className = 'card-chevron';
    chev.setAttribute('aria-hidden', 'true');
    collapseBtn.appendChild(chev);
    collapseBtn.addEventListener('click', () => {
      profileLinksExpanded = !profileLinksExpanded;
      buildProfilePopoverContent(pop, settings);
      applyPopoverStyles(settings);
    });

    headRow.appendChild(avatarWrap);
    headRow.appendChild(info);
    headRow.appendChild(collapseBtn);

    const manageBtn = document.createElement('a');
    manageBtn.className = 'profile-manage-btn';
    manageBtn.href = 'https://myaccount.google.com/';
    manageBtn.appendChild(createGoogleGLogo(18));
    const manageTxt = document.createElement('span');
    manageTxt.textContent = 'Manage your Google Account';
    manageBtn.appendChild(manageTxt);

    card.appendChild(headRow);
    card.appendChild(manageBtn);
    pop.appendChild(card);

    // Direct links to Google's real Account Chooser, Login, and Sign-Out pages
    if (profileLinksExpanded) {
      const stack = document.createElement('div');
      stack.className = 'profile-links-stack';

      [
        {
          label: 'Switch account',
          sub: 'accounts.google.com',
          href: 'https://accounts.google.com/AccountChooser',
          icon: createSwitchSvg(16),
        },
        {
          label: 'Add another account',
          sub: 'Sign in with Google',
          href: 'https://accounts.google.com/AddSession',
          icon: createPlusSvg(17),
        },
        {
          label: 'Sign out of all accounts',
          sub: 'accounts.google.com/Logout',
          href: 'https://accounts.google.com/Logout',
          icon: createSignOutSvg(16),
        },
      ].forEach((rowItem) => {
        const a = document.createElement('a');
        a.className = 'profile-stack-row is-action';
        a.href = rowItem.href;

        const iconWrap = document.createElement('span');
        iconWrap.className = 'profile-stack-icon is-ghost';
        iconWrap.appendChild(rowItem.icon);

        const meta = document.createElement('span');
        meta.className = 'profile-stack-meta';
        const t = document.createElement('span');
        t.className = 'profile-stack-title';
        t.textContent = rowItem.label;
        const sub = document.createElement('span');
        sub.className = 'profile-stack-sub';
        sub.textContent = rowItem.sub;
        meta.appendChild(t);
        meta.appendChild(sub);

        a.appendChild(iconWrap);
        a.appendChild(meta);
        stack.appendChild(a);
      });

      pop.appendChild(stack);
    }

    // "Get a Google AI plan" pill button
    const aiPlan = document.createElement('a');
    aiPlan.className = 'profile-ai-plan-btn';
    aiPlan.href = 'https://one.google.com/explore-plan/gemini-advanced';
    aiPlan.appendChild(createGeminiStarSvg(18));
    const aiTxt = document.createElement('span');
    aiTxt.textContent = 'Get a Google AI plan';
    aiPlan.appendChild(aiTxt);
    pop.appendChild(aiPlan);

    // "Privacy policy • Terms of Service" footer
    const legal = document.createElement('div');
    legal.className = 'profile-footer-legal';
    const priv = document.createElement('a');
    priv.href = 'https://policies.google.com/privacy';
    priv.textContent = 'Privacy policy';
    const dot = document.createElement('span');
    dot.textContent = '•';
    const terms = document.createElement('a');
    terms.href = 'https://policies.google.com/terms';
    terms.textContent = 'Terms of Service';
    legal.appendChild(priv);
    legal.appendChild(dot);
    legal.appendChild(terms);
    pop.appendChild(legal);
  }

  /* ---------- In-page Profile Edit Dialog (Name, Gmail, Colours & Photo) ---------- */
  function closeProfileEditDialog() {
    const backdrop = document.getElementById('profile-edit-backdrop');
    if (backdrop) backdrop.classList.add('hidden');
    profileEditDialogOpen = false;
  }

  function openProfileEditDialog() {
    const state = getStateFn();
    if (!state) return;
    const backdrop = document.getElementById('profile-edit-backdrop');
    const body = document.getElementById('profile-edit-body');
    if (!backdrop || !body) return;

    const settings = state.settings;
    let pickedAvatarColor = settings.profileAvatarColor || '#384a6c';
    let pickedTextColor = settings.profileTextColor || '';
    let pendingFile = null;
    let removePhoto = false;
    let tempPreviewUrl = null;

    body.textContent = '';

    const form = document.createElement('form');
    form.className = 'dialog-form';
    form.noValidate = true;

    // Avatar preview + Upload / Remove photo
    const avRow = document.createElement('div');
    avRow.className = 'profile-edit-avatar-row';

    const avPreview = document.createElement('div');
    avPreview.className = 'profile-edit-avatar-preview';

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.className = 'sr-only';
    fileInput.accept = 'image/*,.gif';

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.id = 'profile-edit-name';
    nameInput.className = 'dialog-input';
    nameInput.maxLength = 48;
    nameInput.placeholder = 'Google Account';
    nameInput.value = settings.profileName || '';

    const emailInput = document.createElement('input');
    emailInput.type = 'email';
    emailInput.id = 'profile-edit-email';
    emailInput.className = 'dialog-input';
    emailInput.maxLength = 80;
    emailInput.placeholder = 'you@gmail.com';
    emailInput.value = settings.profileEmail || '';

    const refreshPreview = () => {
      avPreview.textContent = '';
      const currentUrl = !removePhoto ? media.getActiveAvatarUrl() : null;
      const showUrl = tempPreviewUrl || currentUrl;
      if (showUrl) {
        avPreview.style.background = '';
        const img = document.createElement('img');
        img.src = showUrl;
        img.alt = 'Profile photo preview';
        avPreview.appendChild(img);
        return;
      }
      avPreview.style.background = pickedAvatarColor;
      const typedName = (nameInput.value || '').trim();
      if (typedName) {
        avPreview.textContent = typedName.charAt(0).toUpperCase();
      } else {
        avPreview.appendChild(createUserSilhouetteSvg(28));
      }
    };

    nameInput.addEventListener('input', refreshPreview);

    const avBtns = document.createElement('div');
    avBtns.className = 'btn-row';
    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'btn';
    upBtn.textContent = 'Upload photo';
    upBtn.addEventListener('click', () => fileInput.click());

    const rmBtn = document.createElement('button');
    rmBtn.type = 'button';
    rmBtn.className = 'btn btn-danger';
    rmBtn.textContent = 'Remove';
    rmBtn.disabled = !media.hasAvatarPreview();
    rmBtn.addEventListener('click', () => {
      pendingFile = null;
      removePhoto = true;
      if (tempPreviewUrl) {
        URL.revokeObjectURL(tempPreviewUrl);
        tempPreviewUrl = null;
      }
      rmBtn.disabled = true;
      refreshPreview();
    });

    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      fileInput.value = '';
      if (!file) return;
      if (tempPreviewUrl) URL.revokeObjectURL(tempPreviewUrl);
      pendingFile = file;
      removePhoto = false;
      tempPreviewUrl = URL.createObjectURL(file);
      rmBtn.disabled = false;
      refreshPreview();
    });

    avBtns.appendChild(upBtn);
    avBtns.appendChild(rmBtn);
    avRow.appendChild(avPreview);
    avRow.appendChild(avBtns);
    avRow.appendChild(fileInput);

    // Name field
    const nameField = document.createElement('div');
    nameField.className = 'dialog-field';
    const nameLabel = document.createElement('label');
    nameLabel.className = 'dialog-label';
    nameLabel.htmlFor = 'profile-edit-name';
    nameLabel.textContent = 'Account name';
    nameField.appendChild(nameLabel);
    nameField.appendChild(nameInput);

    // Gmail field
    const emailField = document.createElement('div');
    emailField.className = 'dialog-field';
    const emailLabel = document.createElement('label');
    emailLabel.className = 'dialog-label';
    emailLabel.htmlFor = 'profile-edit-email';
    emailLabel.textContent = 'Gmail / Email';
    emailField.appendChild(emailLabel);
    emailField.appendChild(emailInput);

    // Name & Gmail text colour field
    const textColorField = document.createElement('div');
    textColorField.className = 'dialog-field';
    const textColorLabel = document.createElement('label');
    textColorLabel.className = 'dialog-label';
    textColorLabel.htmlFor = 'profile-edit-text-color';
    textColorLabel.textContent = 'Name & Gmail colour';

    const textColorRow = document.createElement('div');
    textColorRow.className = 'color-row';
    const textColorPicker = document.createElement('input');
    textColorPicker.type = 'color';
    textColorPicker.id = 'profile-edit-text-color';
    textColorPicker.className = 'color-picker';
    textColorPicker.value = pickedTextColor || '#ffffff';

    const textColorHex = document.createElement('input');
    textColorHex.type = 'text';
    textColorHex.className = 'panel-input';
    textColorHex.maxLength = 7;
    textColorHex.placeholder = 'Default';
    textColorHex.value = pickedTextColor;
    textColorHex.setAttribute('aria-label', 'Name and Gmail hex colour');

    const textColorReset = document.createElement('button');
    textColorReset.type = 'button';
    textColorReset.className = 'btn link-clear-btn';
    textColorReset.textContent = 'Reset';
    textColorReset.disabled = !pickedTextColor;

    textColorPicker.addEventListener('input', () => {
      pickedTextColor = textColorPicker.value;
      textColorHex.value = pickedTextColor;
      textColorReset.disabled = false;
    });
    textColorHex.addEventListener('input', () => {
      const raw = textColorHex.value.trim();
      if (/^#[0-9a-fA-F]{6}$/.test(raw)) {
        pickedTextColor = raw;
        textColorPicker.value = raw;
        textColorReset.disabled = false;
      }
    });
    textColorReset.addEventListener('click', () => {
      pickedTextColor = '';
      textColorPicker.value = '#ffffff';
      textColorHex.value = '';
      textColorReset.disabled = true;
    });

    textColorRow.appendChild(textColorPicker);
    textColorRow.appendChild(textColorHex);
    textColorRow.appendChild(textColorReset);
    textColorField.appendChild(textColorLabel);
    textColorField.appendChild(textColorRow);

    // Avatar badge colour (when no photo)
    const avColorField = document.createElement('div');
    avColorField.className = 'dialog-field';
    const avColorLabel = document.createElement('span');
    avColorLabel.className = 'dialog-label';
    avColorLabel.textContent = 'Avatar colour (when no photo)';

    const swatches = document.createElement('div');
    swatches.className = 'profile-color-swatches';
    const palette = ['#384a6c', ...ACCOUNT_COLORS];
    palette.forEach((hex) => {
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'profile-color-swatch';
      sw.style.background = hex;
      sw.title = hex;
      sw.setAttribute('aria-label', `Avatar colour ${hex}`);
      if (hex.toLowerCase() === pickedAvatarColor.toLowerCase()) {
        sw.classList.add('is-active');
      }
      sw.addEventListener('click', () => {
        pickedAvatarColor = hex;
        swatches.querySelectorAll('.profile-color-swatch').forEach((s) => s.classList.remove('is-active'));
        sw.classList.add('is-active');
        refreshPreview();
      });
      swatches.appendChild(sw);
    });
    avColorField.appendChild(avColorLabel);
    avColorField.appendChild(swatches);

    const actions = document.createElement('div');
    actions.className = 'dialog-actions';
    const rightBtns = document.createElement('div');
    rightBtns.className = 'dialog-actions-right';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('click', () => {
      if (tempPreviewUrl) URL.revokeObjectURL(tempPreviewUrl);
      closeProfileEditDialog();
    });

    const saveBtn = document.createElement('button');
    saveBtn.type = 'submit';
    saveBtn.className = 'btn btn-primary';
    saveBtn.textContent = 'Save';

    rightBtns.appendChild(cancelBtn);
    rightBtns.appendChild(saveBtn);
    actions.appendChild(rightBtns);

    form.appendChild(avRow);
    form.appendChild(nameField);
    form.appendChild(emailField);
    form.appendChild(textColorField);
    form.appendChild(avColorField);
    form.appendChild(actions);

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      settings.profileName = nameInput.value.trim().slice(0, 48);
      settings.profileEmail = emailInput.value.trim().slice(0, 80);
      settings.profileTextColor = pickedTextColor;
      settings.profileAvatarColor = pickedAvatarColor;

      if (pendingFile) {
        try {
          media.stageAvatarFile(pendingFile);
          settings.hasProfileAvatar = true;
        } catch (err) {
          onShowToastFn(err.message);
          return;
        }
      } else if (removePhoto) {
        media.stageAvatarClear();
        settings.hasProfileAvatar = false;
      }

      if (tempPreviewUrl) {
        URL.revokeObjectURL(tempPreviewUrl);
        tempPreviewUrl = null;
      }

      await onSaveProfileFn(state);
      renderTopBar(state);
      closeProfileEditDialog();
    });

    body.appendChild(form);
    refreshPreview();
    backdrop.classList.remove('hidden');
    profileEditDialogOpen = true;
    nameInput.focus();
  }

  function showPopover(kind, anchorBtn, forceOpen = false) {
    if (!forceOpen && isEditModeFn()) return;
    const state = getStateFn();
    if (!state) return;

    const alreadyOpen = openPopover === kind;
    closePopovers();
    if (!forceOpen && alreadyOpen) return;

    const popId = kind === 'apps' ? 'apps-popover' : 'profile-popover';
    const pop = document.getElementById(popId);
    if (!pop) return;

    applyPopoverStyles(state.settings);
    if (kind === 'apps') buildAppsPopoverContent(pop, state.settings);
    else buildProfilePopoverContent(pop, state.settings);

    pop.classList.remove('hidden');
    if (anchorBtn) {
      positionPopoverNearAnchor(pop, anchorBtn);
      anchorBtn.classList.add('is-open');
      anchorBtn.setAttribute('aria-expanded', 'true');
    } else {
      positionPopoverNearAnchor(pop, document.body);
    }
    openPopover = kind;
  }

  function refreshOpenPopover() {
    if (!openPopover) return;
    const state = getStateFn();
    if (!state) return;
    const popId = openPopover === 'apps' ? 'apps-popover' : 'profile-popover';
    const pop = document.getElementById(popId);
    if (!pop || pop.classList.contains('hidden')) return;
    applyPopoverStyles(state.settings);
    if (openPopover === 'apps') buildAppsPopoverContent(pop, state.settings);
    else buildProfilePopoverContent(pop, state.settings);
  }

  function previewPopover(kind) {
    if (openPopover === kind) {
      closePopovers();
      return null;
    }
    showPopover(kind, null, true);
    return openPopover;
  }

  function createTopBarItemNode(id, settings) {
    if (id === 'gmail') {
      const a = document.createElement('a');
      a.className = 'top-link top-link-gmail';
      a.href = 'https://mail.google.com/';
      a.textContent = 'Gmail';
      return a;
    }
    if (id === 'images') {
      const a = document.createElement('a');
      a.className = 'top-link top-link-images';
      a.href = 'https://www.google.com/imghp';
      a.textContent = 'Images';
      return a;
    }
    if (id === 'apps') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'top-apps-btn';
      btn.setAttribute('aria-label', 'Google apps');
      btn.setAttribute('aria-haspopup', 'menu');
      btn.setAttribute('aria-expanded', 'false');
      btn.title = 'Google apps';
      btn.appendChild(createNineDotsSvg());
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        showPopover('apps', btn, false);
      });
      return btn;
    }
    if (id === 'profile') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'top-profile-btn';
      btn.setAttribute('aria-label', 'Google Account');
      btn.setAttribute('aria-haspopup', 'dialog');
      btn.setAttribute('aria-expanded', 'false');
      btn.title = 'Google Account';
      fillAvatarContent(btn, settings, 20);
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        showPopover('profile', btn, false);
      });
      return btn;
    }
    return null;
  }

  function isItemEnabled(settings, id) {
    if (id === 'gmail') return Boolean(settings.showGmail);
    if (id === 'images') return Boolean(settings.showImages);
    if (id === 'apps') return Boolean(settings.showApps);
    if (id === 'profile') return Boolean(settings.showProfile);
    return false;
  }

  function renderTopBar(state) {
    const groupEl = document.getElementById('el-topLinks');
    const freeLayer = document.getElementById('free-topbar-layer');
    if (!groupEl || !freeLayer || !state) return;

    const settings = state.settings;
    const isFree = settings.topBarMode === 'free';
    const order = ['gmail', 'images', 'apps', 'profile'];

    groupEl.textContent = '';
    freeLayer.textContent = '';
    groupEl.style.setProperty('--topbar-gap', `${settings.topBarGap ?? 18}px`);

    if (isFree) {
      order.forEach((id) => {
        const node = createTopBarItemNode(id, settings);
        if (!node) return;
        const wrap = document.createElement('div');
        wrap.className = 'layout-item topbar-free-item';
        wrap.dataset.elementId = `top:${id}`;
        wrap.dataset.topbarItem = id;
        wrap.appendChild(node);
        freeLayer.appendChild(wrap);
      });
    } else {
      order.forEach((id) => {
        if (!isItemEnabled(settings, id)) return;
        const node = createTopBarItemNode(id, settings);
        if (node) {
          node.dataset.topbarItem = id;
          groupEl.appendChild(node);
        }
      });
    }

    refreshOpenPopover();
  }

  function captureGroupPositionsToFree(state) {
    const groupEl = document.getElementById('el-topLinks');
    if (!groupEl || groupEl.classList.contains('is-hidden')) return;

    const vw = Math.max(window.innerWidth || 1, 1);
    const vh = Math.max(window.innerHeight || 1, 1);
    const scale = state.layout.elements.topLinks?.scale || 1;
    state.layout.freeTopBar = state.layout.freeTopBar || {};

    ['gmail', 'images', 'apps', 'profile'].forEach((id) => {
      const node = groupEl.querySelector(`[data-topbar-item="${id}"]`);
      if (!node) return;
      const rect = node.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      state.layout.freeTopBar[id] = {
        xPct: Number(((cx / vw) * 100).toFixed(3)),
        yPct: Number(((cy / vh) * 100).toFixed(3)),
        scale,
        visible: isItemEnabled(state.settings, id),
      };
    });
  }

  function initTopBar(opts) {
    if (opts?.isEditMode) isEditModeFn = opts.isEditMode;
    if (opts?.getState) getStateFn = opts.getState;
    if (opts?.onSaveProfile) onSaveProfileFn = opts.onSaveProfile;
    if (opts?.onShowToast) onShowToastFn = opts.onShowToast;

    const editBackdrop = document.getElementById('profile-edit-backdrop');
    const editCloseBtn = document.getElementById('profile-edit-close');
    if (editCloseBtn) editCloseBtn.addEventListener('click', closeProfileEditDialog);
    if (editBackdrop) {
      editBackdrop.addEventListener('click', (event) => {
        if (event.target === editBackdrop) closeProfileEditDialog();
      });
    }

    document.addEventListener('click', (event) => {
      if (!openPopover || isEditModeFn() || profileEditDialogOpen) return;
      if (
        event.target.closest('.topbar-popover') ||
        event.target.closest('.top-apps-btn') ||
        event.target.closest('.top-profile-btn') ||
        event.target.closest('#profile-edit-backdrop')
      ) {
        return;
      }
      closePopovers();
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (profileEditDialogOpen) closeProfileEditDialog();
        else if (openPopover) closePopovers();
      }
    });

    window.addEventListener('resize', () => {
      if (openPopover && !isEditModeFn()) closePopovers();
    });
  }

  window.NT = window.NT || {};
  window.NT.topbar = {
    initTopBar,
    renderTopBar,
    applyPopoverStyles,
    refreshOpenPopover,
    previewPopover,
    closePopovers,
    openProfileEditDialog,
    captureGroupPositionsToFree,
    isItemEnabled,
  };
})();
