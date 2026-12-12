(() => {
  // Background, shadow height and material stops for the eight demo SKUs.
  const palette = [
    ['#e9edf0', 56, '#5d7690', '#9eb6cc', '#7794ae', '#4b657f'],
    ['#ebe9e6', 58, '#292d34', '#515760', '#303744', '#1d232b'],
    ['#e3eaee', 50, '#d6d3c7', '#fffdf6', '#ece7d9', '#cbc6b9'],
    ['#edefed', 58, '#808587', '#fafcff', '#b7bfc6', '#888f98', '#dee3e4'],
    ['#eae8e5', 57, '#ac9278', '#efe4d2', '#d2bea8', '#b59f87'],
    ['#e6e9ed', 58, '#171b22', '#444955', '#262b36', '#0a0c12'],
    ['#e8ebe4', 49, '#162d26', '#416857', '#214c3a', '#14382a'],
    ['#efe9e2', 56, '#773b1c', '#c78851', '#af6933', '#824722'],
  ];

  const shapes = [
    // Crew neck tee
    `<path d="M24 8Q32 10 40 8L52 13 61 26 49 32 46 27 47 56Q32 59 17 56L18 27 15 32 3 26 12 13Z"/>
    <path d="M24 8Q32 11 40 8Q39 15 32 16Q25 15 24 8" fill="#192d42" opacity=".53"/>
    <path d="M23 9C24 20 40 20 41 9M12 14Q19 19 18 28M52 14Q45 19 46 28M18 53Q32 56 46 53M5 24L16 30M59 24L48 30" fill="none" stroke="#14283c" stroke-opacity=".28"/>
    <path d="M17 25L24 36 20 24 20 42 17 55ZM47 24L40 40 45 34 41 51 46 56Z" fill="#0d2947" opacity=".16"/>
    <path d="M35 23H43V29L39 31 35 29Z" fill="#fff" opacity=".17"/>`,
    // Backpack
    `<path d="M24 11Q26 -1 40 6L42 11M14 24C1 27 7 53 16 53M46 20C64 17 62 55 48 53" fill="none" stroke="#353940" stroke-width="4"/>
    <path d="M14 22Q14 8 31 8Q49 8 51 21L54 50Q54 59 43 59H18Q9 59 10 50Z"/>
    <path d="M39 10Q49 15 47 31L48 57Q55 56 54 49L51 21Q49 12 39 10M10 39L14 38V56L10 52Z" fill="#090d12" opacity=".45"/>
    <path d="M15 31Q15 12 31 13Q46 12 45 31" fill="none" stroke="#181d25" stroke-width="1.6"/>
    <rect x="14" y="33" width="31" height="22" rx="6" stroke="#101720" stroke-opacity=".6"/>
    <path d="M16 39H43M49 32L54 33" stroke="#141a20" stroke-width="1.7"/>
    <path d="M19 39L18 43M40 17L39 21" stroke="#d3cbc3" stroke-width="1.5"/>
    <rect x="25" y="22" width="10" height="6" rx="1" fill="#ba9976"/><path d="M27 25H33" stroke="#846244"/>`,
    // Low-top sneaker
    `<g transform="rotate(-13 32 35)">
    <path d="M3 37Q3 30 9 21Q13 18 16 22Q23 31 29 18L47 33Q59 35 60 41Q59 48 48 48H5Q0 45 3 37Z"/>
    <path d="M4 35L16 29 24 41 13 41ZM39 37L47 32Q58 35 60 41L41 42Z" fill="#989488" opacity=".52"/>
    <path d="M9 22L17 23Q24 29 29 20L33 24 26 30 17 29Z" fill="#525865"/>
    <path d="M16 33L23 38 37 31 40 33 24 42 16 36Z" fill="#49647e"/>
    <path d="M26 27L32 24M30 30L36 27M35 32L39 30M39 35L43 32" stroke="#fff" stroke-width="2.1"/>
    <path d="M3 39Q27 40 36 42Q55 44 60 39L61 43Q60 51 40 50L3 47Z" fill="#fff" stroke="#cac7bf"/>
    <path d="M4 47L40 50Q56 51 60 45" fill="none" stroke="#766451" stroke-width="2" stroke-dasharray="4 .8"/></g>`,
    // Insulated bottle
    `<rect x="20" y="13" width="25" height="46" rx="5"/>
    <path d="M20 17Q32 20 45 17L45 22Q32 25 20 22Z" fill="#232b35" opacity=".73"/>
    <rect x="20" y="6" width="25" height="12" rx="3" fill="#3e4650"/>
    <ellipse cx="32.5" cy="7" rx="12.5" ry="2.4" fill="#676e79"/>
    <path d="M21 13Q32 15 44 13M21 54Q31 57 44 54" fill="none" stroke="#fff" opacity=".6"/>
    <path d="M24 10H29V16H24Z" fill="#bcc5ca"/>
    <path d="M28 42L31 37 33 40 35 38 38 42Z" fill="#344352" opacity=".55"/>`,
    // Hooded sweatshirt
    `<path d="M20 16Q17 4 32 4Q48 4 44 16L53 20 61 47 54 51 47 37 48 58H16L17 37 10 51 3 47 11 20Z"/>
    <path d="M20 15Q29 3 44 15L33 23Z" fill="#483c34" opacity=".48"/>
    <path d="M12 21L18 30 17 37 20 53H45L47 37 46 29 52 21M20 16L32 24 44 16M19 50L24 39H40L45 50Z" fill="none" stroke="#574837" opacity=".28"/>
    <path d="M4 47L3 52 9 55 11 50M53 51L55 55 61 52 60 47M16 53H48V58H16" fill="#5b452d" opacity=".23"/>
    <path d="M29 22L28 35M35 22L36 33" stroke="white" stroke-width="1.4"/>`,
    // Headphones
    `<g transform="rotate(15 32 32)"><path d="M11 39C0 -1 62 -8 53 39" fill="none" stroke="#242832" stroke-width="8"/>
    <path d="M8 32C4 0 57 -4 56 31" fill="none" stroke="#656975" stroke-width="2"/>
    <path d="M10 28L12 42M54 26L52 42" stroke="#acb0b8" stroke-width="4"/>
    <g transform="rotate(-15 15 43)"><rect x="5" y="32" width="17" height="25" rx="8"/><rect x="15" y="30" width="11" height="29" rx="5" fill="#242732"/></g>
    <g transform="rotate(15 47 43)"><rect x="36" y="30" width="13" height="29" rx="6" fill="#23262d"/><rect x="41" y="31" width="17" height="27" rx="8"/>
    <ellipse cx="50" cy="44" rx="6" ry="10" stroke="#7e838c" stroke-width=".7"/></g></g>`,
    // Six-panel cap
    `<path d="M4 36Q5 10 29 11Q51 11 52 37L36 46Q15 45 4 36"/>
    <path d="M5 36Q19 27 35 36L52 35 47 42 32 46Q18 45 5 36Z" fill="#17261d" opacity=".34"/>
    <path d="M22 39Q32 32 52 35L62 43Q61 49 42 51Q36 51 22 39Z"/>
    <path d="M28 12Q18 16 22 39M28 12Q45 18 42 34M27 41Q44 54 60 43" fill="none" stroke="#151e1c" stroke-opacity=".45"/>
    <ellipse cx="28" cy="11" rx="3" ry="1.6"/><path d="M29 28L33 22 35 25 37 23 40 28Z" fill="#f3eedc"/>`,
    // Saddle bag
    `<path d="M10 30C4 -4 56 -4 53 32" fill="none" stroke="#734726" stroke-width="4"/>
    <path d="M10 25C10 -1 52 -1 52 25" fill="none" stroke="#d6af87" stroke-width="1.3"/>
    <rect x="7" y="23" width="50" height="34" rx="7"/>
    <path d="M8 30V49Q8 56 16 56H51L54 51L15 50 12 30Z" fill="#48210b" opacity=".28"/>
    <path d="M8 26Q8 22 14 22H51Q56 22 56 26L54 39Q31 49 10 39Z" stroke="#824829"/>
    <path d="M10 26L12 37Q32 46 52 37L54 26" stroke="#feedc8" stroke-width=".7" fill="none" stroke-dasharray="2 1.5"/>
    <rect x="27" y="38" width="10" height="8" rx="2" fill="#e2bb73" stroke="#794726"/><rect x="29" y="41" width="6" height="2" fill="#7b521f"/>`,
  ];

  let uid = 0;
  window.productArt = (index) => {
    const key = Number.isInteger(index) && palette[index] ? index : 0;
    const [bg, floor, ...tones] = palette[key];
    const id = 'sku-art-' + ++uid;
    const stops = tones.map((tone, i) =>
      `<stop offset="${i / (tones.length - 1)}" stop-color="${tone}"/>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" class="product-art" aria-hidden="true" width="52" height="52" viewBox="0 0 64 64">
      <defs>
        <linearGradient id="${id}" x2="1" y2="${key === 3 ? 0 : .35}">${stops}</linearGradient>
        <radialGradient id="${id}-shadow">
          <stop stop-color="#181a20" stop-opacity=".33"/><stop offset="1" stop-color="#181a20" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="64" height="64" rx="5" fill="${bg}"/>
      <ellipse cx="32" cy="${floor}" rx="${key === 3 ? 18 : 28}" ry="5" fill="url(#${id}-shadow)"/>
      <g fill="url(#${id})" stroke-linejoin="round" stroke-linecap="round">${shapes[key]}</g>
    </svg>`;
  };
})();
