// Defaults used until the owner saves Settings in the admin. Values in [BRACKETS] must be filled before launch.
export const DEFAULT_SETTINGS = {
  store: {
    business_name: 'BRHMA', legal_name: 'Goldenbond Ventures Private Limited', address: '[REGISTERED ADDRESS]', contact_email: '[CONTACT EMAIL]', contact_phone: '[CONTACT PHONE]',
    gst_number: '[GSTIN]', return_days: '[RETURN DAYS]', exchange_days: '7', refund_days: '[REFUND DAYS]', dispatch_days: '[DISPATCH DAYS]', delivery_days: '[DELIVERY DAYS]',
    jurisdiction: '[CITY AND STATE]', grievance_name: '[GRIEVANCE OFFICER NAME]', grievance_email: '[GRIEVANCE EMAIL]', grievance_phone: '[GRIEVANCE PHONE]',
    return_shipping: '[WHO PAYS RETURN SHIPPING AND HOW MUCH]', policy_date: '[EFFECTIVE DATE]', meta_pixel_id: '',
  },
  commerce: { order_prefix: 'BR', shipping_fee: 99, free_shipping_min: 2999, cod_enabled: true, cod_fee: 100, cod_upfront_percent: 0, cod_otp_required: true },
};
