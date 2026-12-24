/** Small SVG drawings for the layered and cartoon demos. Presentation attributes
 * only (iOS ignores <style> blocks inside <svg>, docs/guide/typed-templates.md), and no XML comments. */

export const WINDMILL_TOWER = `<svg viewBox="0 0 120 160" xmlns="http://www.w3.org/2000/svg"><path d="M50 30 L70 30 L84 160 L36 160 Z" fill="#e9c46a"/><rect x="52" y="120" width="16" height="40" fill="#8d5524"/><circle cx="60" cy="30" r="8" fill="#6d4c41"/></svg>`;

export const WINDMILL_BLADES = `<svg viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg"><g fill="#f4f1de" stroke="#6d4c41" stroke-width="2"><path d="M80 80 L72 8 L88 8 Z"/><path d="M80 80 L152 72 L152 88 Z"/><path d="M80 80 L88 152 L72 152 Z"/><path d="M80 80 L8 88 L8 72 Z"/></g><circle cx="80" cy="80" r="8" fill="#6d4c41"/></svg>`;

export const SUN_CORE = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="30" fill="#ffd166"/><circle cx="40" cy="45" r="3" fill="#6d4c41"/><circle cx="60" cy="45" r="3" fill="#6d4c41"/><path d="M38 58 Q50 68 62 58" stroke="#6d4c41" stroke-width="3" fill="none"/></svg>`;

export const SUN_RAYS = `<svg viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg"><g fill="#ffb703">${Array.from({ length: 12 }, (_, i) => `<path d="M80 2 L86 22 L74 22 Z" transform="rotate(${i * 30} 80 80)"/>`).join('')}</g></svg>`;

export const CLOUD = `<svg viewBox="0 0 120 60" xmlns="http://www.w3.org/2000/svg"><g fill="#ffffff"><circle cx="35" cy="38" r="20"/><circle cx="60" cy="28" r="24"/><circle cx="85" cy="38" r="18"/><rect x="30" y="38" width="60" height="20" rx="10"/></g></svg>`;

export const BALLOON = `<svg viewBox="0 0 80 120" xmlns="http://www.w3.org/2000/svg"><path d="M40 4 C70 4 76 40 60 62 L48 78 L32 78 L20 62 C4 40 10 4 40 4 Z" fill="#ef476f"/><path d="M40 4 C50 20 50 60 44 78 L36 78 C30 60 30 20 40 4 Z" fill="#ffd166"/><path d="M34 80 L30 96 M46 80 L50 96" stroke="#6d4c41" stroke-width="2"/><rect x="28" y="96" width="24" height="18" rx="3" fill="#8d5524"/></svg>`;

export const BIRD_UP = `<svg viewBox="0 0 60 30" xmlns="http://www.w3.org/2000/svg"><path d="M2 22 Q16 2 30 18 Q44 2 58 22" stroke="#22223b" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;

export const HILLS = `<svg viewBox="0 0 400 120" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><path d="M0 70 Q60 20 130 60 T260 50 T400 60 L400 120 L0 120 Z" fill="#2a9d8f"/><path d="M0 95 Q90 55 190 90 T400 85 L400 120 L0 120 Z" fill="#264653"/></svg>`;

export const TREE = `<svg viewBox="0 0 60 100" xmlns="http://www.w3.org/2000/svg"><rect x="26" y="60" width="8" height="40" fill="#6d4c41"/><circle cx="30" cy="40" r="26" fill="#2d6a4f"/><circle cx="20" cy="50" r="16" fill="#40916c"/><circle cx="42" cy="48" r="14" fill="#40916c"/></svg>`;

export const FOX_HEAD = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><path d="M14 10 L36 34 L64 34 L86 10 L80 56 C76 78 62 90 50 92 C38 90 24 78 20 56 Z" fill="#f3722c"/><path d="M28 58 C34 74 44 84 50 86 C56 84 66 74 72 58 C62 64 38 64 28 58 Z" fill="#fff1e6"/><circle cx="38" cy="52" r="5" fill="#22223b"/><circle cx="62" cy="52" r="5" fill="#22223b"/><circle cx="50" cy="76" r="5" fill="#22223b"/></svg>`;

export const FOX_BODY = `<svg viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg"><path d="M20 20 C20 4 80 4 80 20 L84 100 C84 116 16 116 16 100 Z" fill="#f3722c"/><path d="M36 30 C36 20 64 20 64 30 L66 96 C66 106 34 106 34 96 Z" fill="#fff1e6"/></svg>`;

export const FOX_LEG = `<svg viewBox="0 0 30 70" xmlns="http://www.w3.org/2000/svg"><rect x="6" y="0" width="18" height="56" rx="9" fill="#d65a1f"/><ellipse cx="15" cy="60" rx="12" ry="8" fill="#22223b"/></svg>`;

export const FOX_TAIL = `<svg viewBox="0 0 120 70" xmlns="http://www.w3.org/2000/svg"><path d="M110 40 C90 0 20 0 6 30 C30 24 50 40 70 56 C90 66 108 60 110 40 Z" fill="#f3722c"/><path d="M6 30 C18 26 28 28 36 34 C24 40 12 40 6 30 Z" fill="#fff1e6"/></svg>`;

export const STAR = `<svg viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg"><path d="M10 0 L12.5 7.5 L20 10 L12.5 12.5 L10 20 L7.5 12.5 L0 10 L7.5 7.5 Z" fill="#fff3b0"/></svg>`;

export const MOON = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><path d="M60 10 A40 40 0 1 0 90 70 A32 32 0 1 1 60 10 Z" fill="#f1faee"/></svg>`;
