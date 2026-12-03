const ML_PER_OZ = 29.5735;
const ONE_GALLON_ML = 3785; // 128 oz, the highest daily goal

// A simple daily water target: about 35 ml per kg of body weight,
// rounded to the nearest 50 ml, at least 1.5 litres and at most 1 US gallon.
// General guidance only: people need more in heat or on hard training days.
function waterTargetMl(weightKg) {
  if (!weightKg) return 2500;
  const ml = Math.round((weightKg * 35) / 50) * 50;
  return Math.min(ONE_GALLON_ML, Math.max(1500, ml));
}

module.exports = { ML_PER_OZ, waterTargetMl };