(function () {
  const App = (window.PlatypusApp = window.PlatypusApp || {});

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Clean inline SVG UI icons (zero external libraries)
  const ICON_PATHS = {
    arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    settings:
      '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    play: '<polygon points="6 3 20 12 6 21 6 3" fill="currentColor"/>',
    rotateCcw: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    smartphone: '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
    notebook:
      '<path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4"/><path d="M2 6h4"/><path d="M2 10h4"/><path d="M2 14h4"/><path d="M2 18h4"/><path d="M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"/>',
    layers:
      '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
    trophy:
      '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    users:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    minus: '<path d="M5 12h14"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    refreshCw:
      '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
    eyeOff:
      '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
    fingerprint:
      '<path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/>',
    shieldAlert:
      '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
    skipForward: '<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" x2="19" y1="5" y2="19"/>',
    xCircle:
      '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    bookOpen:
      '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    volume2:
      '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
    vibrate:
      '<path d="m2 8 2 2-2 2 2 2-2 2"/><path d="m22 8-2 2 2 2-2 2 2 2"/><rect width="8" height="14" x="8" y="5" rx="1"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    download:
      '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    share:
      '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" x2="12" y1="2" y2="15"/>',
    dices:
      '<rect width="12" height="12" x="2" y="10" rx="2" ry="2"/><path d="m17.92 14 3.5-3.5a2.24 2.24 0 0 0 0-3l-5-4.92a2.24 2.24 0 0 0-3 0L10 6"/><path d="M6 18h.01"/><path d="M10 14h.01"/><path d="M15 6h.01"/><path d="M18 9h.01"/>',
    grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    shuffle:
      '<path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/>',
    penLine:
      '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>',
    trash:
      '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
    copy:
      '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    upload:
      '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    monitor:
      '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>',
    wifiOff:
      '<path d="M12 20h.01"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/><path d="M5 12.859a10 10 0 0 1 5.17-2.69"/><path d="M19 12.859a10 10 0 0 0-2.007-1.523"/><path d="M2 8.82a15 15 0 0 1 4.177-2.643"/><path d="M22 8.82a15 15 0 0 0-11.288-3.764"/><path d="m2 2 20 20"/>',
    checkCircle:
      '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  };

  function icon(name, cls) {
    const body = ICON_PATHS[name] || '';
    return (
      '<svg class="' +
      (cls || 'ico-5') +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      body +
      '</svg>'
    );
  }

  function platypusMascot(variant, cls) {
    const v = variant || 'default';
    const isChameleon = v === 'chameleon';
    const bodyColor = isChameleon ? '#10B981' : '#F28C18';
    const tailColor = isChameleon ? '#047857' : '#D97306';

    let extra = '';
    if (v === 'cape') {
      extra +=
        '<path d="M36 46 C14 52, 8 74, 18 86 L42 74 Z M84 46 C106 52, 112 74, 102 86 L78 74 Z" fill="#0099D8"/>';
    }

    const tail = isChameleon
      ? '<path d="M84 78 C102 78, 108 62, 98 56 C90 52, 86 62, 93 65" stroke="' +
        tailColor +
        '" stroke-width="7" stroke-linecap="round" fill="none"/>'
      : '<ellipse cx="92" cy="75" rx="14" ry="8" transform="rotate(-14 92 75)" fill="' +
        tailColor +
        '"/>';

    const spots = isChameleon
      ? '<circle cx="44" cy="74" r="5" fill="#059669" fill-opacity="0.55"/><circle cx="74" cy="76" r="4" fill="#F28C18" fill-opacity="0.7"/>'
      : '';

    const arms =
      v === 'happy' || v === 'cape'
        ? '<path d="M36 58 Q22 44 26 36" stroke="#1A1D20" stroke-width="4.5" stroke-linecap="round"/><path d="M84 58 Q98 44 94 36" stroke="#1A1D20" stroke-width="4.5" stroke-linecap="round"/>'
        : '<path d="M36 62 Q24 68 28 76" stroke="#1A1D20" stroke-width="4.5" stroke-linecap="round"/><path d="M84 62 Q96 68 92 76" stroke="#1A1D20" stroke-width="4.5" stroke-linecap="round"/>';

    const hat =
      v === 'detective'
        ? '<g><path d="M36 30 Q60 10 84 30 Z" fill="#1A1D20"/><rect x="30" y="27" width="60" height="6" rx="3" fill="#1A1D20"/><rect x="43" y="22" width="34" height="4" rx="2" fill="#0099D8"/></g>'
        : '';

    const crest = isChameleon
      ? '<g><path d="M52 24 L60 12 L68 24 Z" fill="#047857"/></g>'
      : '';

    let eyes = '';
    if (v === 'oops') {
      eyes =
        '<path d="M44 43 L52 51 M52 43 L44 51" stroke="#1A1D20" stroke-width="3.5" stroke-linecap="round"/>' +
        '<path d="M68 43 L76 51 M76 43 L68 51" stroke="#1A1D20" stroke-width="3.5" stroke-linecap="round"/>';
    } else if (isChameleon) {
      eyes =
        '<rect x="38" y="38" width="19" height="14" rx="5" fill="#1A1D20"/>' +
        '<rect x="63" y="38" width="19" height="14" rx="5" fill="#1A1D20"/>' +
        '<line x1="57" y1="45" x2="63" y2="45" stroke="#1A1D20" stroke-width="3.5"/>' +
        '<line x1="42" y1="42" x2="47" y2="42" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>' +
        '<line x1="67" y1="42" x2="72" y2="42" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>';
    } else {
      eyes =
        '<circle cx="48" cy="46" r="7.5" fill="#FFFFFF"/>' +
        '<circle cx="72" cy="46" r="7.5" fill="#FFFFFF"/>' +
        '<circle cx="49" cy="46" r="3.8" fill="#1A1D20"/>' +
        '<circle cx="71" cy="46" r="3.8" fill="#1A1D20"/>' +
        '<circle cx="50.5" cy="44.5" r="1.2" fill="#FFFFFF"/>' +
        '<circle cx="72.5" cy="44.5" r="1.2" fill="#FFFFFF"/>';
    }

    const loupe =
      v === 'detective'
        ? '<g transform="translate(76, 62)"><circle cx="10" cy="10" r="9" fill="#E9F7FD" stroke="#1A1D20" stroke-width="3.5"/><line x1="16.5" y1="16.5" x2="24" y2="24" stroke="#1A1D20" stroke-width="4" stroke-linecap="round"/></g>'
        : '';

    return (
      '<svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" class="' +
      (cls || 'mascot-20') +
      '" aria-hidden="true">' +
      '<ellipse cx="60" cy="108" rx="34" ry="6" fill="#0099D8" fill-opacity="0.22"/>' +
      extra +
      '<path d="M46 86 V105 M46 105 L38 106 M46 105 L43 108" stroke="#1A1D20" stroke-width="4.5" stroke-linecap="round"/>' +
      '<path d="M72 86 V105 M72 105 L80 106 M72 105 L75 108" stroke="#1A1D20" stroke-width="4.5" stroke-linecap="round"/>' +
      tail +
      '<path d="M34 62 C34 36, 46 24, 60 24 C74 24, 86 36, 86 62 C86 80, 78 90, 60 90 C42 90, 34 80, 34 62 Z" fill="' +
      bodyColor +
      '"/>' +
      spots +
      arms +
      hat +
      crest +
      eyes +
      '<path d="M44 56 C44 51, 76 51, 76 56 C78 64, 70 69, 60 69 C50 69, 42 64, 44 56 Z" fill="#1A1D20"/>' +
      '<circle cx="55" cy="58" r="1.4" fill="' +
      bodyColor +
      '"/>' +
      '<circle cx="65" cy="58" r="1.4" fill="' +
      bodyColor +
      '"/>' +
      loupe +
      '</svg>'
    );
  }

  function platypusFamily(cls) {
    return (
      '<svg viewBox="0 0 210 110" fill="none" xmlns="http://www.w3.org/2000/svg" class="' +
      (cls || 'family-home') +
      '" aria-hidden="true">' +
      '<g transform="translate(4, 24)">' +
      '<path d="M22 52 V76 M38 52 V76" stroke="#1A1D20" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M12 42 C12 22, 20 14, 30 14 C40 14, 48 22, 48 42 C48 54, 42 60, 30 60 C18 60, 12 54, 12 42 Z" fill="#F28C18"/>' +
      '<circle cx="24" cy="30" r="5" fill="#FFF"/><circle cx="36" cy="30" r="5" fill="#FFF"/>' +
      '<circle cx="25" cy="30" r="2.5" fill="#1A1D20"/><circle cx="35" cy="30" r="2.5" fill="#1A1D20"/>' +
      '<ellipse cx="30" cy="40" rx="11" ry="5.5" fill="#1A1D20"/></g>' +
      '<g transform="translate(68, 4)">' +
      '<path d="M26 70 V98 M44 70 V98" stroke="#1A1D20" stroke-width="4.5" stroke-linecap="round"/>' +
      '<path d="M15 48 C15 16, 23 6, 35 6 C47 6, 55 16, 55 48 C55 66, 48 76, 35 76 C22 76, 15 66, 15 48 Z" fill="#F28C18"/>' +
      '<circle cx="28" cy="26" r="5.5" fill="#FFF"/><circle cx="42" cy="26" r="5.5" fill="#FFF"/>' +
      '<circle cx="29" cy="26" r="2.8" fill="#1A1D20"/><circle cx="41" cy="26" r="2.8" fill="#1A1D20"/>' +
      '<ellipse cx="35" cy="37" rx="12" ry="6" fill="#1A1D20"/></g>' +
      '<g transform="translate(142, 42)">' +
      '<path d="M18 40 V58 M34 40 V58" stroke="#1A1D20" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M6 30 C6 16, 15 10, 26 10 C37 10, 46 16, 46 30 C46 42, 38 46, 26 46 C14 46, 6 42, 6 30 Z" fill="#F28C18"/>' +
      '<circle cx="20" cy="24" r="4.5" fill="#FFF"/><circle cx="32" cy="24" r="4.5" fill="#FFF"/>' +
      '<circle cx="21" cy="24" r="2.2" fill="#1A1D20"/><circle cx="31" cy="24" r="2.2" fill="#1A1D20"/>' +
      '<ellipse cx="26" cy="33" rx="10" ry="4.5" fill="#1A1D20"/></g></svg>'
    );
  }

  function pondStrip(cls) {
    return (
      '<svg viewBox="0 0 360 40" fill="none" xmlns="http://www.w3.org/2000/svg" class="' +
      (cls || 'pond-strip') +
      '" aria-hidden="true">' +
      '<path d="M28 24 C60 12, 130 14, 180 18 C235 22, 295 10, 332 22 C348 27, 336 36, 295 36 C240 36, 120 38, 52 35 C20 34, 14 29, 28 24 Z" fill="#00A8E8" fill-opacity="0.22"/>' +
      '<path d="M56 32 L52 14 M64 32 L68 16" stroke="#1A1D20" stroke-width="2" stroke-linecap="round"/>' +
      '<ellipse cx="52" cy="14" rx="2.5" ry="5" fill="#D97306"/>' +
      '<path d="M300 32 L304 14 M310 31 L315 18" stroke="#1A1D20" stroke-width="2" stroke-linecap="round"/>' +
      '<ellipse cx="304" cy="14" rx="2.5" ry="5" fill="#D97306"/>' +
      '<g transform="translate(158, 6)">' +
      '<path d="M8 24 C8 10, 14 4, 22 4 C30 4, 36 10, 36 24 Z" fill="#F28C18"/>' +
      '<circle cx="17" cy="14" r="3.5" fill="#FFFFFF"/><circle cx="27" cy="14" r="3.5" fill="#FFFFFF"/>' +
      '<circle cx="17.5" cy="14" r="1.8" fill="#1A1D20"/><circle cx="26.5" cy="14" r="1.8" fill="#1A1D20"/>' +
      '<ellipse cx="22" cy="21" rx="8" ry="3.8" fill="#1A1D20"/></g>' +
      '<path d="M142 31 Q150 28 158 31 M202 31 Q210 28 218 31" stroke="#0099D8" stroke-width="2" stroke-linecap="round"/></svg>'
    );
  }

  function peekingPlatypus(cls) {
    return (
      '<svg viewBox="0 0 64 40" fill="none" xmlns="http://www.w3.org/2000/svg" class="' +
      (cls || 'peeking-abs') +
      '" aria-hidden="true">' +
      '<path d="M12 40 C12 18, 20 8, 32 8 C44 8, 52 18, 52 40 Z" fill="#FFFFFF" fill-opacity="0.92"/>' +
      '<circle cx="25" cy="22" r="4.5" fill="#1A1D20"/><circle cx="39" cy="22" r="4.5" fill="#1A1D20"/>' +
      '<circle cx="26" cy="21" r="1.5" fill="#FFFFFF"/><circle cx="40" cy="21" r="1.5" fill="#FFFFFF"/>' +
      '<ellipse cx="32" cy="31" rx="10" ry="5" fill="#1A1D20"/></svg>'
    );
  }

  const BURST_PARTICLES = [
    { x: -110, y: -70, r: -120, color: '#F28C18', size: 10 },
    { x: -75, y: -105, r: 75, color: '#0099D8', size: 8 },
    { x: -35, y: -120, r: -45, color: '#10B981', size: 9 },
    { x: 10, y: -125, r: 135, color: '#F28C18', size: 11 },
    { x: 55, y: -110, r: -90, color: '#0099D8', size: 9 },
    { x: 95, y: -80, r: 105, color: '#F59E0B', size: 10 },
    { x: 120, y: -40, r: -165, color: '#10B981', size: 8 },
    { x: -125, y: -30, r: 150, color: '#F59E0B', size: 8 },
    { x: -60, y: -55, r: 210, color: '#1A1D20', size: 7 },
    { x: 65, y: -50, r: -210, color: '#1A1D20', size: 7 },
  ];

  function victoryBurst() {
    const items = BURST_PARTICLES.map(function (p, idx) {
      return (
        '<span class="victory-particle" style="width:' +
        p.size +
        'px;height:' +
        p.size +
        'px;background:' +
        p.color +
        ';--bx:' +
        p.x +
        'px;--by:' +
        p.y +
        'px;--br:' +
        p.r +
        'deg;animation-delay:' +
        idx * 20 +
        'ms;"></span>'
      );
    }).join('');
    return '<div class="victory-burst" aria-hidden="true"><div class="victory-burst-origin">' + items + '</div></div>';
  }

  App.ui = {
    esc,
    icon,
    platypusMascot,
    platypusFamily,
    pondStrip,
    peekingPlatypus,
    victoryBurst,
  };
})();
