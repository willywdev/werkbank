export interface Unit {
  id: string
  label: string
  symbol: string
  /** Converts a value in this unit to the category's base unit. */
  toBase: (value: number) => number
  fromBase: (value: number) => number
}

export interface UnitCategory {
  id: string
  label: string
  icon: string
  units: Unit[]
  /** Lowest allowed value in the base unit, e.g. absolute zero. */
  minBase?: number
}

function linear(id: string, label: string, symbol: string, factor: number): Unit {
  return { id, label, symbol, toBase: v => v * factor, fromBase: v => v / factor }
}

function affine(id: string, label: string, symbol: string, scale: number, offset: number): Unit {
  // base = (value + offset) * scale. Subtracting the offset can leave cancellation noise
  // (491.67 °R → 5.7e-14 °C), so results far below the offset's precision are snapped to zero.
  return {
    id,
    label,
    symbol,
    toBase: v => (v + offset) * scale,
    fromBase: (v) => {
      const result = v / scale - offset
      return Math.abs(result) < offset * 1e-12 ? 0 : result
    }
  }
}

// Exact definitions: international inch/foot/yard/mile, avoirdupois pound, US liquid gallon, imperial gallon.
export const UNIT_CATEGORIES: UnitCategory[] = [
  {
    id: 'length',
    label: 'Length',
    icon: 'i-pixelarticons-arrows-horizontal',
    units: [
      linear('mm', 'Millimetre', 'mm', 0.001),
      linear('cm', 'Centimetre', 'cm', 0.01),
      linear('m', 'Metre', 'm', 1),
      linear('km', 'Kilometre', 'km', 1000),
      linear('in', 'Inch', 'in', 0.0254),
      linear('ft', 'Foot', 'ft', 0.3048),
      linear('yd', 'Yard', 'yd', 0.9144),
      linear('mi', 'Mile', 'mi', 1609.344),
      linear('nmi', 'Nautical mile', 'nmi', 1852)
    ]
  },
  {
    id: 'mass',
    label: 'Weight',
    icon: 'i-pixelarticons-package',
    units: [
      linear('mg', 'Milligram', 'mg', 0.000001),
      linear('g', 'Gram', 'g', 0.001),
      linear('kg', 'Kilogram', 'kg', 1),
      linear('t', 'Tonne', 't', 1000),
      linear('oz', 'Ounce', 'oz', 0.028349523125),
      linear('lb', 'Pound', 'lb', 0.45359237),
      linear('st', 'Stone', 'st', 6.35029318)
    ]
  },
  {
    id: 'temperature',
    label: 'Temperature',
    icon: 'i-pixelarticons-thermometer',
    minBase: 0,
    units: [
      affine('c', 'Celsius', '°C', 1, 273.15),
      affine('f', 'Fahrenheit', '°F', 5 / 9, 459.67),
      affine('k', 'Kelvin', 'K', 1, 0),
      affine('r', 'Rankine', '°R', 5 / 9, 0)
    ]
  },
  {
    id: 'data',
    label: 'Data size',
    icon: 'i-pixelarticons-sd',
    minBase: 0,
    units: [
      linear('bit', 'Bit', 'bit', 1 / 8),
      linear('B', 'Byte', 'B', 1),
      linear('kB', 'Kilobyte', 'kB', 1e3),
      linear('KiB', 'Kibibyte', 'KiB', 2 ** 10),
      linear('MB', 'Megabyte', 'MB', 1e6),
      linear('MiB', 'Mebibyte', 'MiB', 2 ** 20),
      linear('GB', 'Gigabyte', 'GB', 1e9),
      linear('GiB', 'Gibibyte', 'GiB', 2 ** 30),
      linear('TB', 'Terabyte', 'TB', 1e12),
      linear('TiB', 'Tebibyte', 'TiB', 2 ** 40),
      linear('PB', 'Petabyte', 'PB', 1e15),
      linear('PiB', 'Pebibyte', 'PiB', 2 ** 50)
    ]
  },
  {
    id: 'area',
    label: 'Area',
    icon: 'i-pixelarticons-section',
    minBase: 0,
    units: [
      linear('cm2', 'Square centimetre', 'cm²', 1e-4),
      linear('m2', 'Square metre', 'm²', 1),
      linear('ha', 'Hectare', 'ha', 1e4),
      linear('km2', 'Square kilometre', 'km²', 1e6),
      linear('ft2', 'Square foot', 'ft²', 0.09290304),
      linear('ac', 'Acre', 'ac', 4046.8564224),
      linear('mi2', 'Square mile', 'mi²', 2589988.110336)
    ]
  },
  {
    id: 'volume',
    label: 'Volume',
    icon: 'i-pixelarticons-coffee',
    minBase: 0,
    units: [
      linear('ml', 'Millilitre', 'ml', 0.001),
      linear('l', 'Litre', 'l', 1),
      linear('m3', 'Cubic metre', 'm³', 1000),
      linear('floz', 'US fluid ounce', 'fl oz', 0.0295735295625),
      linear('cup', 'US cup', 'cup', 0.2365882365),
      linear('gal', 'US gallon', 'gal', 3.785411784),
      linear('impgal', 'Imperial gallon', 'imp gal', 4.54609)
    ]
  },
  {
    id: 'speed',
    label: 'Speed',
    icon: 'i-pixelarticons-speed-fast',
    units: [
      linear('mps', 'Metres per second', 'm/s', 1),
      linear('kmh', 'Kilometres per hour', 'km/h', 1 / 3.6),
      linear('mph', 'Miles per hour', 'mph', 0.44704),
      linear('kn', 'Knot', 'kn', 1852 / 3600),
      linear('fps', 'Feet per second', 'ft/s', 0.3048)
    ]
  },
  {
    id: 'time',
    label: 'Time',
    icon: 'i-pixelarticons-hourglass',
    units: [
      linear('ms', 'Millisecond', 'ms', 0.001),
      linear('s', 'Second', 's', 1),
      linear('min', 'Minute', 'min', 60),
      linear('h', 'Hour', 'h', 3600),
      linear('d', 'Day', 'd', 86400),
      linear('wk', 'Week', 'wk', 604800),
      linear('yr', 'Year (365.2425 days)', 'yr', 31556952)
    ]
  }
]

export function findCategory(id: string): UnitCategory {
  const category = UNIT_CATEGORIES.find(c => c.id === id)
  if (!category) throw new Error(`Unknown category “${id}”.`)
  return category
}

function findUnit(category: UnitCategory, id: string): Unit {
  const unit = category.units.find(u => u.id === id)
  if (!unit) throw new Error(`Unknown unit “${id}”.`)
  return unit
}

/** Accepts “1,234.5”, “1 234,5” is not guessed: a single comma is treated as the decimal separator. */
export function parseNumber(input: string): number {
  let value = input.trim().replace(/[\s_']/g, '')
  if (/^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(value)) value = value.replace(/,/g, '')
  else if (/^[+-]?\d*,\d+$/.test(value)) value = value.replace(',', '.')
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(value)) throw new Error('Enter a number, e.g. 12.5 or 1e6.')
  const number = Number(value)
  if (!Number.isFinite(number)) throw new Error('This number is too large.')
  return number
}

export function convert(value: number, categoryId: string, fromId: string, toId: string): number {
  const category = findCategory(categoryId)
  const base = findUnit(category, fromId).toBase(value)
  if (category.minBase !== undefined && base < category.minBase - 1e-9) {
    throw new Error(category.id === 'temperature' ? 'This is below absolute zero.' : 'The value cannot be negative.')
  }
  return findUnit(category, toId).fromBase(base)
}

export function convertAll(value: number, categoryId: string, fromId: string): { unit: Unit, value: number }[] {
  const category = findCategory(categoryId)
  return category.units.map(unit => ({ unit, value: convert(value, categoryId, fromId, unit.id) }))
}

/** Up to 12 significant digits, which hides binary floating point noise like 2.5399999999999996. */
export function formatNumber(value: number): string {
  if (value === 0 || Object.is(value, -0)) return '0'
  const rounded = Number(value.toPrecision(12))
  const abs = Math.abs(rounded)
  if (abs >= 1e15 || abs < 1e-6) return rounded.toExponential().replace(/\.?0+e/, 'e')
  return rounded.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 20 })
}
