const NHTSA_BASE = 'https://api.nhtsa.gov'
const EPA_BASE = 'https://www.fueleconomy.gov/ws/rest'
const CACHE_TTL = 15 * 60 * 1000
const cache = new Map()

async function getJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) })
  if (!response.ok) throw new Error(`Upstream request failed: ${response.status}`)
  return response.json()
}

function cached(key, loader) {
  const current = cache.get(key)
  if (current && current.expires > Date.now()) return current.value
  const value = loader().catch(() => null)
  cache.set(key, { value, expires: Date.now() + CACHE_TTL })
  return value
}

async function recalls(vehicle) {
  const params = new URLSearchParams({ make: vehicle.make, model: vehicle.model, modelYear: String(vehicle.year) })
  const data = await getJson(`${NHTSA_BASE}/recalls/recallsByVehicle?${params}`)
  return (data.results || []).map((item) => ({
    campaign: item.NHTSACampaignNumber,
    component: item.Component,
    summary: item.Summary,
    consequence: item.Conequence,
    remedy: item.Remedy,
    reportDate: item.ReportReceivedDate,
  }))
}

async function fuelEconomy(vehicle) {
  const params = new URLSearchParams({ year: String(vehicle.year), make: vehicle.make, model: vehicle.model })
  const options = await getJson(`${EPA_BASE}/vehicle/menu/options?${params}`)
  const rows = options.menuItem || []
  const records = await Promise.all(rows.slice(0, 8).map(async (row) => {
    const record = await getJson(`${EPA_BASE}/vehicle/${row.value}`)
    return { id: Number(row.value), option: row.text, city: record.city08, highway: record.highway08, combined: record.comb08, fuelType: record.fuelType, annualFuelCost: record.annualFuelCost }
  }))
  return records.filter((record) => record.combined)
}

export function vehicleInsights(vehicle) {
  const key = `${vehicle.year}:${vehicle.make}:${vehicle.model}`
  return cached(key, async () => {
    const [recallResult, fuelResult] = await Promise.allSettled([recalls(vehicle), fuelEconomy(vehicle)])
    return {
      sources: { recalls: 'NHTSA', fuelEconomy: 'U.S. EPA / DOE FuelEconomy.gov' },
      recalls: recallResult.status === 'fulfilled' ? recallResult.value : [],
      fuelEconomy: fuelResult.status === 'fulfilled' ? fuelResult.value : [],
      unavailable: { recalls: recallResult.status === 'rejected', fuelEconomy: fuelResult.status === 'rejected' },
    }
  })
}
