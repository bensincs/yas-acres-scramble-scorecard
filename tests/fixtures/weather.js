export function weatherFixture(day) {
  return { hourly:{time:Array.from({length:24},(_,i)=>day+'T'+String(i).padStart(2,'0')+':00'),
    temperature_2m:Array(24).fill(28),relative_humidity_2m:Array(24).fill(62),
    wind_speed_10m:Array(24).fill(20),wind_direction_10m:Array(24).fill(315)},
    daily:{time:[day],temperature_2m_min:[24],temperature_2m_max:[31]} };
}
