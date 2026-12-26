'use strict';

// Curated global cities mapped to exact IANA time zones (100% offline, DST-aware via Intl).
const WORLD_CITIES = [
  // East Asia
  { id: 'Asia/Taipei', en: 'Taipei', zh: '台北', countryEn: 'Taiwan', countryZh: '台灣', code: 'TPE', aliases: 'taiwan formosa 臺灣 台灣 臺北 高雄 台中' },
  { id: 'Asia/Tokyo', en: 'Tokyo', zh: '東京', countryEn: 'Japan', countryZh: '日本', code: 'TYO', aliases: 'japan osaka kyoto 日本 大阪 京都' },
  { id: 'Asia/Seoul', en: 'Seoul', zh: '首爾', countryEn: 'South Korea', countryZh: '南韓', code: 'SEL', aliases: 'korea busan 韓國 釜山' },
  { id: 'Asia/Hong_Kong', en: 'Hong Kong', zh: '香港', countryEn: 'Hong Kong', countryZh: '香港', code: 'HKG', aliases: 'hk kowloon' },
  { id: 'Asia/Macau', en: 'Macau', zh: '澳門', countryEn: 'Macau', countryZh: '澳門', code: 'MFM', aliases: 'macao' },
  { id: 'Asia/Shanghai', en: 'Shanghai', zh: '上海', countryEn: 'China', countryZh: '中國', code: 'SHA', aliases: 'beijing shenzhen china 北京 深圳 廣州 杭州' },
  { id: 'Asia/Ulaanbaatar', en: 'Ulaanbaatar', zh: '烏蘭巴托', countryEn: 'Mongolia', countryZh: '蒙古', code: 'ULN', aliases: 'mongolia' },

  // Southeast & South Asia
  { id: 'Asia/Singapore', en: 'Singapore', zh: '新加坡', countryEn: 'Singapore', countryZh: '新加坡', code: 'SIN', aliases: 'sgp sg' },
  { id: 'Asia/Kuala_Lumpur', en: 'Kuala Lumpur', zh: '吉隆坡', countryEn: 'Malaysia', countryZh: '馬來西亞', code: 'KUL', aliases: 'malaysia penang 馬來西亞 檳城' },
  { id: 'Asia/Bangkok', en: 'Bangkok', zh: '曼谷', countryEn: 'Thailand', countryZh: '泰國', code: 'BKK', aliases: 'thailand chiang mai 泰國 清邁' },
  { id: 'Asia/Ho_Chi_Minh', en: 'Ho Chi Minh City', zh: '胡志明市', countryEn: 'Vietnam', countryZh: '越南', code: 'SGN', aliases: 'vietnam hanoi saigon 越南 河內 西貢' },
  { id: 'Asia/Manila', en: 'Manila', zh: '馬尼拉', countryEn: 'Philippines', countryZh: '菲律賓', code: 'MNL', aliases: 'philippines cebu 菲律賓 宿霧' },
  { id: 'Asia/Jakarta', en: 'Jakarta', zh: '雅加達', countryEn: 'Indonesia', countryZh: '印尼', code: 'JKT', aliases: 'indonesia 印尼' },
  { id: 'Asia/Makassar', en: 'Bali', zh: '峇里島', countryEn: 'Indonesia', countryZh: '印尼', code: 'DPS', aliases: 'denpasar indonesia' },
  { id: 'Asia/Yangon', en: 'Yangon', zh: '仰光', countryEn: 'Myanmar', countryZh: '緬甸', code: 'RGN', aliases: 'myanmar burma' },
  { id: 'Asia/Dhaka', en: 'Dhaka', zh: '達卡', countryEn: 'Bangladesh', countryZh: '孟加拉', code: 'DAC', aliases: 'bangladesh' },
  { id: 'Asia/Kathmandu', en: 'Kathmandu', zh: '加德滿都', countryEn: 'Nepal', countryZh: '尼泊爾', code: 'KTM', aliases: 'nepal' },
  { id: 'Asia/Kolkata', en: 'Bengaluru / Mumbai', zh: '印度（班加羅爾）', countryEn: 'India', countryZh: '印度', code: 'IST', aliases: 'india delhi bangalore mumbai kolkata chennai 印度 德里 孟買 班加羅爾' },
  { id: 'Asia/Colombo', en: 'Colombo', zh: '可倫坡', countryEn: 'Sri Lanka', countryZh: '斯里蘭卡', code: 'CMB', aliases: 'sri lanka' },
  { id: 'Asia/Karachi', en: 'Karachi', zh: '喀拉蚩', countryEn: 'Pakistan', countryZh: '巴基斯坦', code: 'KHI', aliases: 'pakistan lahore islamabad' },
  { id: 'Asia/Tashkent', en: 'Tashkent', zh: '塔什干', countryEn: 'Uzbekistan', countryZh: '烏茲別克', code: 'TAS', aliases: 'uzbekistan' },
  { id: 'Asia/Almaty', en: 'Almaty', zh: '阿拉木圖', countryEn: 'Kazakhstan', countryZh: '哈薩克', code: 'ALA', aliases: 'kazakhstan' },

  // Middle East
  { id: 'Asia/Dubai', en: 'Dubai', zh: '杜拜', countryEn: 'UAE', countryZh: '阿聯酋', code: 'DXB', aliases: 'uae abu dhabi 阿布達比 阿聯酋' },
  { id: 'Asia/Riyadh', en: 'Riyadh', zh: '利雅德', countryEn: 'Saudi Arabia', countryZh: '沙烏地阿拉伯', code: 'RUH', aliases: 'saudi' },
  { id: 'Asia/Qatar', en: 'Doha', zh: '杜哈', countryEn: 'Qatar', countryZh: '卡達', code: 'DOH', aliases: 'qatar' },
  { id: 'Asia/Tehran', en: 'Tehran', zh: '德黑蘭', countryEn: 'Iran', countryZh: '伊朗', code: 'IKA', aliases: 'iran' },
  { id: 'Asia/Jerusalem', en: 'Tel Aviv / Jerusalem', zh: '特拉維夫', countryEn: 'Israel', countryZh: '以色列', code: 'TLV', aliases: 'israel jerusalem 以色列 耶路撒冷' },
  { id: 'Asia/Amman', en: 'Amman', zh: '安曼', countryEn: 'Jordan', countryZh: '約旦', code: 'AMM', aliases: 'jordan' },

  // Oceania
  { id: 'Australia/Sydney', en: 'Sydney', zh: '雪梨', countryEn: 'Australia', countryZh: '澳洲', code: 'SYD', aliases: 'australia nsw 澳洲 悉尼' },
  { id: 'Australia/Melbourne', en: 'Melbourne', zh: '墨爾本', countryEn: 'Australia', countryZh: '澳洲', code: 'MEL', aliases: 'australia vic 澳洲' },
  { id: 'Australia/Brisbane', en: 'Brisbane', zh: '布里斯本', countryEn: 'Australia', countryZh: '澳洲', code: 'BNE', aliases: 'australia qld gold coast 澳洲' },
  { id: 'Australia/Adelaide', en: 'Adelaide', zh: '阿德萊德', countryEn: 'Australia', countryZh: '澳洲', code: 'ADL', aliases: 'australia sa' },
  { id: 'Australia/Perth', en: 'Perth', zh: '伯斯', countryEn: 'Australia', countryZh: '澳洲', code: 'PER', aliases: 'australia wa 澳洲' },
  { id: 'Pacific/Auckland', en: 'Auckland', zh: '奧克蘭', countryEn: 'New Zealand', countryZh: '紐西蘭', code: 'AKL', aliases: 'new zealand wellington 紐西蘭' },
  { id: 'Pacific/Fiji', en: 'Suva', zh: '蘇瓦', countryEn: 'Fiji', countryZh: '斐濟', code: 'SUV', aliases: 'fiji' },
  { id: 'Pacific/Guam', en: 'Guam', zh: '關島', countryEn: 'Guam', countryZh: '關島', code: 'GUM', aliases: 'guam' },
  { id: 'Pacific/Honolulu', en: 'Honolulu', zh: '檀香山', countryEn: 'USA (Hawaii)', countryZh: '美國（夏威夷）', code: 'HNL', aliases: 'hawaii 夏威夷' },

  // Europe
  { id: 'Europe/London', en: 'London', zh: '倫敦', countryEn: 'United Kingdom', countryZh: '英國', code: 'LDN', aliases: 'uk britain gmt bst manchester edinburgh 英國 英格蘭' },
  { id: 'Europe/Dublin', en: 'Dublin', zh: '都柏林', countryEn: 'Ireland', countryZh: '愛爾蘭', code: 'DUB', aliases: 'ireland 愛爾蘭' },
  { id: 'Europe/Lisbon', en: 'Lisbon', zh: '里斯本', countryEn: 'Portugal', countryZh: '葡萄牙', code: 'LIS', aliases: 'portugal porto 葡萄牙' },
  { id: 'Atlantic/Reykjavik', en: 'Reykjavik', zh: '雷克雅維克', countryEn: 'Iceland', countryZh: '冰島', code: 'KEF', aliases: 'iceland 冰島' },
  { id: 'Europe/Paris', en: 'Paris', zh: '巴黎', countryEn: 'France', countryZh: '法國', code: 'PAR', aliases: 'france lyon cet cest 法國' },
  { id: 'Europe/Berlin', en: 'Berlin', zh: '柏林', countryEn: 'Germany', countryZh: '德國', code: 'BER', aliases: 'germany munich frankfurt hamburg 德國 慕尼黑 法蘭克福' },
  { id: 'Europe/Amsterdam', en: 'Amsterdam', zh: '阿姆斯特丹', countryEn: 'Netherlands', countryZh: '荷蘭', code: 'AMS', aliases: 'netherlands holland rotterdam 荷蘭' },
  { id: 'Europe/Brussels', en: 'Brussels', zh: '布魯塞爾', countryEn: 'Belgium', countryZh: '比利時', code: 'BRU', aliases: 'belgium 比利時' },
  { id: 'Europe/Zurich', en: 'Zurich', zh: '蘇黎世', countryEn: 'Switzerland', countryZh: '瑞士', code: 'ZRH', aliases: 'switzerland geneva 瑞士 日內瓦' },
  { id: 'Europe/Vienna', en: 'Vienna', zh: '維也納', countryEn: 'Austria', countryZh: '奧地利', code: 'VIE', aliases: 'austria 奧地利' },
  { id: 'Europe/Madrid', en: 'Madrid', zh: '馬德里', countryEn: 'Spain', countryZh: '西班牙', code: 'MAD', aliases: 'spain barcelona 西班牙 巴塞隆納' },
  { id: 'Europe/Rome', en: 'Rome', zh: '羅馬', countryEn: 'Italy', countryZh: '義大利', code: 'ROM', aliases: 'italy milan 義大利 米蘭' },
  { id: 'Europe/Prague', en: 'Prague', zh: '布拉格', countryEn: 'Czechia', countryZh: '捷克', code: 'PRG', aliases: 'czech 捷克' },
  { id: 'Europe/Warsaw', en: 'Warsaw', zh: '華沙', countryEn: 'Poland', countryZh: '波蘭', code: 'WAW', aliases: 'poland krakow 波蘭' },
  { id: 'Europe/Budapest', en: 'Budapest', zh: '布達佩斯', countryEn: 'Hungary', countryZh: '匈牙利', code: 'BUD', aliases: 'hungary 匈牙利' },
  { id: 'Europe/Stockholm', en: 'Stockholm', zh: '斯德哥爾摩', countryEn: 'Sweden', countryZh: '瑞典', code: 'STO', aliases: 'sweden 瑞典' },
  { id: 'Europe/Oslo', en: 'Oslo', zh: '奧斯陸', countryEn: 'Norway', countryZh: '挪威', code: 'OSL', aliases: 'norway 挪威' },
  { id: 'Europe/Copenhagen', en: 'Copenhagen', zh: '哥本哈根', countryEn: 'Denmark', countryZh: '丹麥', code: 'CPH', aliases: 'denmark 丹麥' },
  { id: 'Europe/Helsinki', en: 'Helsinki', zh: '赫爾辛基', countryEn: 'Finland', countryZh: '芬蘭', code: 'HEL', aliases: 'finland 芬蘭' },
  { id: 'Europe/Tallinn', en: 'Tallinn', zh: '塔林', countryEn: 'Estonia', countryZh: '愛沙尼亞', code: 'TLL', aliases: 'estonia' },
  { id: 'Europe/Athens', en: 'Athens', zh: '雅典', countryEn: 'Greece', countryZh: '希臘', code: 'ATH', aliases: 'greece 希臘' },
  { id: 'Europe/Bucharest', en: 'Bucharest', zh: '布加勒斯特', countryEn: 'Romania', countryZh: '羅馬尼亞', code: 'OTP', aliases: 'romania' },
  { id: 'Europe/Kyiv', en: 'Kyiv', zh: '基輔', countryEn: 'Ukraine', countryZh: '烏克蘭', code: 'IEV', aliases: 'ukraine kiev 烏克蘭' },
  { id: 'Europe/Istanbul', en: 'Istanbul', zh: '伊斯坦堡', countryEn: 'Turkey', countryZh: '土耳其', code: 'IST', aliases: 'turkey ankara 土耳其' },
  { id: 'Europe/Moscow', en: 'Moscow', zh: '莫斯科', countryEn: 'Russia', countryZh: '俄羅斯', code: 'MOW', aliases: 'russia saint petersburg 俄羅斯' },

  // Africa
  { id: 'Africa/Cairo', en: 'Cairo', zh: '開羅', countryEn: 'Egypt', countryZh: '埃及', code: 'CAI', aliases: 'egypt 埃及' },
  { id: 'Africa/Johannesburg', en: 'Johannesburg', zh: '約翰尼斯堡', countryEn: 'South Africa', countryZh: '南非', code: 'JNB', aliases: 'south africa cape town 南非 開普敦' },
  { id: 'Africa/Nairobi', en: 'Nairobi', zh: '奈洛比', countryEn: 'Kenya', countryZh: '肯亞', code: 'NBO', aliases: 'kenya' },
  { id: 'Africa/Lagos', en: 'Lagos', zh: '拉哥斯', countryEn: 'Nigeria', countryZh: '奈及利亞', code: 'LOS', aliases: 'nigeria' },
  { id: 'Africa/Casablanca', en: 'Casablanca', zh: '卡薩布蘭卡', countryEn: 'Morocco', countryZh: '摩洛哥', code: 'CMN', aliases: 'morocco' },
  { id: 'Africa/Accra', en: 'Accra', zh: '阿克拉', countryEn: 'Ghana', countryZh: '迦納', code: 'ACC', aliases: 'ghana' },

  // North America
  { id: 'America/New_York', en: 'New York', zh: '紐約', countryEn: 'USA', countryZh: '美國', code: 'NYC', aliases: 'usa us est edt boston miami washington atlanta philadelphia 美國 東岸 波士頓 邁阿密 華盛頓' },
  { id: 'America/Toronto', en: 'Toronto', zh: '多倫多', countryEn: 'Canada', countryZh: '加拿大', code: 'YYZ', aliases: 'canada ontario ottawa 加拿大 渥太華' },
  { id: 'America/Montreal', en: 'Montreal', zh: '蒙特婁', countryEn: 'Canada', countryZh: '加拿大', code: 'YUL', aliases: 'canada quebec 加拿大' },
  { id: 'America/Detroit', en: 'Detroit', zh: '底特律', countryEn: 'USA', countryZh: '美國', code: 'DTW', aliases: 'usa michigan' },
  { id: 'America/Chicago', en: 'Chicago', zh: '芝加哥', countryEn: 'USA', countryZh: '美國', code: 'CHI', aliases: 'usa cst cdt dallas houston austin minneapolis 美國 中部 德州 達拉斯 奧斯汀' },
  { id: 'America/Winnipeg', en: 'Winnipeg', zh: '溫尼伯', countryEn: 'Canada', countryZh: '加拿大', code: 'YWG', aliases: 'canada' },
  { id: 'America/Mexico_City', en: 'Mexico City', zh: '墨西哥城', countryEn: 'Mexico', countryZh: '墨西哥', code: 'MEX', aliases: 'mexico cdmx 墨西哥' },
  { id: 'America/Denver', en: 'Denver', zh: '丹佛', countryEn: 'USA', countryZh: '美國', code: 'DEN', aliases: 'usa mst mdt salt lake city boulder 美國 山區' },
  { id: 'America/Phoenix', en: 'Phoenix', zh: '鳳凰城', countryEn: 'USA (Arizona)', countryZh: '美國（亞利桑那）', code: 'PHX', aliases: 'usa arizona no dst 美國 亞利桑那' },
  { id: 'America/Edmonton', en: 'Calgary', zh: '卡加利', countryEn: 'Canada', countryZh: '加拿大', code: 'YYC', aliases: 'canada alberta edmonton' },
  { id: 'America/Los_Angeles', en: 'San Francisco / LA', zh: '舊金山／洛杉磯', countryEn: 'USA', countryZh: '美國', code: 'SFO', aliases: 'usa sf la san francisco los angeles seattle san diego silicon valley pst pdt 美國 西岸 矽谷 洛杉磯 西雅圖' },
  { id: 'America/Vancouver', en: 'Vancouver', zh: '溫哥華', countryEn: 'Canada', countryZh: '加拿大', code: 'YVR', aliases: 'canada bc 加拿大' },
  { id: 'America/Anchorage', en: 'Anchorage', zh: '安克拉治', countryEn: 'USA (Alaska)', countryZh: '美國（阿拉斯加）', code: 'ANC', aliases: 'usa alaska' },
  { id: 'America/St_Johns', en: "St. John's", zh: '聖約翰斯', countryEn: 'Canada (NL)', countryZh: '加拿大（紐芬蘭）', code: 'YYT', aliases: 'canada newfoundland' },
  { id: 'America/Halifax', en: 'Halifax', zh: '哈利法克斯', countryEn: 'Canada', countryZh: '加拿大', code: 'YHZ', aliases: 'canada nova scotia' },

  // Latin America
  { id: 'America/Sao_Paulo', en: 'São Paulo', zh: '聖保羅', countryEn: 'Brazil', countryZh: '巴西', code: 'GRU', aliases: 'brazil rio brasilia 巴西 里約' },
  { id: 'America/Argentina/Buenos_Aires', en: 'Buenos Aires', zh: '布宜諾斯艾利斯', countryEn: 'Argentina', countryZh: '阿根廷', code: 'EZE', aliases: 'argentina 阿根廷' },
  { id: 'America/Santiago', en: 'Santiago', zh: '聖地牙哥', countryEn: 'Chile', countryZh: '智利', code: 'SCL', aliases: 'chile 智利' },
  { id: 'America/Bogota', en: 'Bogotá', zh: '波哥大', countryEn: 'Colombia', countryZh: '哥倫比亞', code: 'BOG', aliases: 'colombia medellin 哥倫比亞' },
  { id: 'America/Lima', en: 'Lima', zh: '利馬', countryEn: 'Peru', countryZh: '秘魯', code: 'LIM', aliases: 'peru 秘魯' },
  { id: 'America/Panama', en: 'Panama City', zh: '巴拿馬市', countryEn: 'Panama', countryZh: '巴拿馬', code: 'PTY', aliases: 'panama' },
  { id: 'America/Montevideo', en: 'Montevideo', zh: '蒙特維多', countryEn: 'Uruguay', countryZh: '烏拉圭', code: 'MVD', aliases: 'uruguay' },
  { id: 'America/Costa_Rica', en: 'San José', zh: '聖荷西', countryEn: 'Costa Rica', countryZh: '哥斯大黎加', code: 'SJO', aliases: 'costa rica' },

  // Reference
  { id: 'UTC', en: 'UTC', zh: 'UTC 世界協調時間', countryEn: 'Universal Time', countryZh: '協調世界時', code: 'UTC', aliases: 'gmt zulu universal coordinated' }
];

const POPULAR_CITY_IDS = [
  'Asia/Taipei', 'Asia/Tokyo', 'Asia/Seoul', 'Asia/Singapore',
  'Asia/Hong_Kong', 'Asia/Kolkata', 'Asia/Dubai', 'Europe/London',
  'Europe/Berlin', 'Europe/Paris', 'America/New_York', 'America/Los_Angeles',
  'Australia/Sydney', 'UTC'
];

const CITY_MAP = new Map(WORLD_CITIES.map(c => [c.id, c]));

function isValidTimeZone(tz) {
  if (typeof tz !== 'string' || !tz.trim()) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function getAllSearchableCities() {
  const seen = new Set(WORLD_CITIES.map(c => c.id));
  const extra = [];
  if (typeof Intl !== 'undefined' && typeof Intl.supportedValuesOf === 'function') {
    try {
      for (const tz of Intl.supportedValuesOf('timeZone')) {
        if (seen.has(tz)) continue;
        seen.add(tz);
        const parts = tz.split('/');
        const cityPart = (parts[parts.length - 1] || tz).replaceAll('_', ' ');
        const regionPart = parts.length > 1 ? parts.slice(0, -1).join(' / ').replaceAll('_', ' ') : 'Time Zone';
        extra.push({
          id: tz,
          en: cityPart,
          zh: cityPart,
          countryEn: regionPart,
          countryZh: regionPart,
          code: '',
          aliases: tz.toLowerCase().replaceAll('_', ' ')
        });
      }
    } catch { /* older browsers */ }
  }
  return WORLD_CITIES.concat(extra);
}

function getCityInfo(tz) {
  if (CITY_MAP.has(tz)) return CITY_MAP.get(tz);
  const parts = String(tz || 'UTC').split('/');
  const cityPart = (parts[parts.length - 1] || tz).replaceAll('_', ' ');
  const regionPart = parts.length > 1 ? parts.slice(0, -1).join(' / ').replaceAll('_', ' ') : 'Time Zone';
  return { id: tz, en: cityPart, zh: cityPart, countryEn: regionPart, countryZh: regionPart, code: '', aliases: '' };
}

if (typeof module !== 'undefined') {
  module.exports = { WORLD_CITIES, POPULAR_CITY_IDS, getAllSearchableCities, getCityInfo, isValidTimeZone };
}
