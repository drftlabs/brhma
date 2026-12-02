export const normalisePhone = (v) => {
  let d = String(v || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return d;
};
export const isPhone = (v) => /^[6-9]\d{9}$/.test(v);
export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || ''));
export const isPin = (v) => /^[1-9]\d{5}$/.test(String(v || ''));
const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** Every field is required, including landmark. The address is house number + area; the shop builds the one-line address from them. Returns { data, errors }. */
export function validateCustomer(c = {}) {
  const house = clean(c.house, 60);
  const area = clean(c.area, 120);
  const data = {
    name: clean(c.name, 80), email: clean(c.email, 120).toLowerCase(), phone: normalisePhone(c.phone), pincode: clean(c.pincode, 6),
    house, area, address: [house, area].filter(Boolean).join(', '), landmark: clean(c.landmark, 120), city: clean(c.city, 60), state: clean(c.state, 60),
  };
  const errors = {};
  if (data.name.length < 2) errors.name = 'Enter your full name.';
  if (!isEmail(data.email)) errors.email = 'Enter a valid email address.';
  if (!isPhone(data.phone)) errors.phone = 'Enter a 10-digit mobile number starting with 6, 7, 8 or 9.';
  if (!house) errors.house = 'Enter your house or flat number.';
  if (area.length < 2) errors.area = 'Enter your area.';
  if (!isPin(data.pincode)) errors.pincode = 'Enter a 6-digit PIN code.';
  if (data.landmark.length < 2) errors.landmark = 'Enter a nearby landmark.';
  if (data.city.length < 2) errors.city = 'Enter your city.';
  if (data.state.length < 2) errors.state = 'Enter your state.';
  return { data, errors, ok: Object.keys(errors).length === 0 };
}
