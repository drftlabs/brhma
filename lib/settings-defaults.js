import { RISK_DEFAULTS } from './risk-defaults.js';
// Defaults used until the owner saves Settings in the admin. Values in [BRACKETS] must be filled before launch.
export const DEFAULT_SETTINGS = {
  store: {
    business_name: 'BRHMA', legal_name: 'Goldenbond Ventures Private Limited', address: '[REGISTERED ADDRESS]', contact_email: '[CONTACT EMAIL]', contact_phone: '[CONTACT PHONE]',
    gst_number: '[GSTIN]', return_days: '[RETURN DAYS]', exchange_days: '7', refund_days: '[REFUND DAYS]', dispatch_days: '[DISPATCH DAYS]', delivery_days: '[DELIVERY DAYS]',
    jurisdiction: '[CITY AND STATE]', grievance_name: '[GRIEVANCE OFFICER NAME]', grievance_email: '[GRIEVANCE EMAIL]', grievance_phone: '[GRIEVANCE PHONE]',
    return_shipping: '[WHO PAYS RETURN SHIPPING AND HOW MUCH]', policy_date: '[EFFECTIVE DATE]', meta_pixel_id: '', clarity_project_id: '', clarity_recordings_url: '',
  },
  commerce: { ...RISK_DEFAULTS, order_prefix: 'BR', shipping_fee: 99, free_shipping_min: 2999, cod_enabled: true, cod_fee: 100, cod_upfront_percent: 0, cod_otp_required: true, blocked_pins: '', cod_off_pins: '', cod_on_pins: '', prepaid_if_flagged: false, prepaid_discount_type: 'none', prepaid_discount_value: 0, prepaid_discount_min: 0, prepaid_discount_cap: 0, cod_free_shipping: false, wa_order_placed: true, wa_shipped: true, wa_delivered: false, wa_recovery: false, recovery_delay_min: 60, recovery_discount_percent: 5, recovery_valid_hours: 24 },
};
