export const ICONS = {
  // タイヤ本体6種
  tire_standard: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v5M12 16v5M3 12h5M16 12h5"/></svg>`,
  tire_racer: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><path d="M12 6l4 9M12 6l-4 9M7 12h10"/></svg>`,
  tire_offroad: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.5 1.5M17.6 17.6l1.5 1.5M19.1 4.9l-1.5 1.5M6.4 17.6l-1.5 1.5"/></svg>`,
  tire_feather: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="2"/><path d="M12 2.5v7.5M12 14v7.5M2.5 12h7.5M14 12h7.5M5.3 5.3l5.3 5.3M13.4 13.4l5.3 5.3"/></svg>`,
  tire_aero: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.22"/><circle cx="12" cy="12" r="5" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>`,
  tire_flywheel: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5" stroke-width="1.8"/><circle cx="12" cy="3.5" r="1.4" fill="currentColor"/><circle cx="12" cy="20.5" r="1.4" fill="currentColor"/><circle cx="3.5" cy="12" r="1.4" fill="currentColor"/><circle cx="20.5" cy="12" r="1.4" fill="currentColor"/></svg>`,

  // 溝（トレッド）4種
  tread_slick: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="3" width="12" height="18" rx="3"/></svg>`,
  tread_v: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="6" y="3" width="12" height="18" rx="3"/><path d="M9 8l3 2.5L15 8M9 12.5l3 2.5 3-2.5M9 17l3 2 3-2"/></svg>`,
  tread_block: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="3" width="12" height="18" rx="3"/><path d="M8.5 7h2.5v2.5H8.5zM13 10.5h2.5V13H13zM8.5 14.5h2.5V17H8.5z" fill="currentColor"/></svg>`,
  tread_spike: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="3" width="12" height="18" rx="3"/><circle cx="9.5" cy="7.5" r="1" fill="currentColor"/><circle cx="14.5" cy="7.5" r="1" fill="currentColor"/><circle cx="9.5" cy="12" r="1" fill="currentColor"/><circle cx="14.5" cy="12" r="1" fill="currentColor"/><circle cx="9.5" cy="16.5" r="1" fill="currentColor"/><circle cx="14.5" cy="16.5" r="1" fill="currentColor"/></svg>`,

  // 計器・天候・エイム・操作
  gyro: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-25 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(25 12 12)"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/></svg>`,
  wind_compass: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="9" stroke-opacity="0.3"/><polygon points="12,4 16,16 12,13.5 8,16" fill="currentColor"/></svg>`,
  weather_clear: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`,
  weather_rain: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 14a4 4 0 0 1-.8-7.9A5.5 5.5 0 0 1 16 7a3.5 3.5 0 0 1 .5 7H6z"/><path d="M8 17l-1.5 3M12 17l-1.5 3M16 17l-1.5 3"/></svg>`,
  weather_snow: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"/></svg>`,
  aim_angle: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20L20 4"/><path d="M14 4h6v6"/><path d="M4 13a7 7 0 0 1 7 7"/></svg>`,
  arrow_left: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`,
  arrow_right: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`,
  speed: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 13l4-4"/><circle cx="12" cy="15" r="1.5" fill="currentColor"/></svg>`,
  flag: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/></svg>`,
  play: `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg>`,
  retry: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`,
  mountain: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 19l6-11 4 6 3-4 5 9H3z"/></svg>`,

  // 美しさ採点3軸アイコン
  style_stability: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M7 12h10"/></svg>`,
  style_form: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 17c4-8 10-10 18-10"/><path d="M16 4l5 3-4 4"/></svg>`,
  style_landing: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v12M8 11l4 4 4-4"/><path d="M4 20h16"/></svg>`,
};

export const FLAGS = {
  JPN: `<svg viewBox="0 0 30 20" width="30" height="20"><rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="6" fill="#bc002d"/></svg>`,
  NOR: `<svg viewBox="0 0 30 20" width="30" height="20"><rect width="30" height="20" fill="#ba0c2f"/><rect x="8" width="6" height="20" fill="#fff"/><rect y="7" width="30" height="6" fill="#fff"/><rect x="9.5" width="3" height="20" fill="#00205b"/><rect y="8.5" width="30" height="3" fill="#00205b"/></svg>`,
  AUT: `<svg viewBox="0 0 30 20" width="30" height="20"><rect width="30" height="20" fill="#ed2939"/><rect y="6.6" width="30" height="6.8" fill="#fff"/></svg>`,
  GER: `<svg viewBox="0 0 30 20" width="30" height="20"><rect width="30" height="6.7" fill="#000"/><rect y="6.7" width="30" height="6.7" fill="#dd0000"/><rect y="13.4" width="30" height="6.6" fill="#ffce00"/></svg>`,
  FIN: `<svg viewBox="0 0 30 20" width="30" height="20"><rect width="30" height="20" fill="#fff"/><rect x="8" width="5" height="20" fill="#003580"/><rect y="7.5" width="30" height="5" fill="#003580"/></svg>`,
  SUI: `<svg viewBox="0 0 30 20" width="30" height="20"><rect width="30" height="20" fill="#da291c"/><rect x="13" y="4" width="4" height="12" fill="#fff"/><rect x="9" y="8" width="12" height="4" fill="#fff"/></svg>`,
  USA: `<svg viewBox="0 0 30 20" width="30" height="20"><rect width="30" height="20" fill="#b22234"/><path d="M0 3h30M0 7h30M0 11h30M0 15h30M0 19h30" stroke="#fff" stroke-width="1.6"/><rect width="13" height="11" fill="#3c3b6e"/></svg>`,
  SLO: `<svg viewBox="0 0 30 20" width="30" height="20"><rect width="30" height="6.7" fill="#fff"/><rect y="6.7" width="30" height="6.7" fill="#005da4"/><rect y="13.4" width="30" height="6.6" fill="#ed1c24"/></svg>`,
};
