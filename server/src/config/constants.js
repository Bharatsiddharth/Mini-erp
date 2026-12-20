const SELLER_STATE = 'Madhya Pradesh';

const STATES = [
  ['01', 'Jammu and Kashmir'], ['02', 'Himachal Pradesh'], ['03', 'Punjab'], ['04', 'Chandigarh'],
  ['05', 'Uttarakhand'], ['06', 'Haryana'], ['07', 'Delhi'], ['08', 'Rajasthan'],
  ['09', 'Uttar Pradesh'], ['10', 'Bihar'], ['11', 'Sikkim'], ['12', 'Arunachal Pradesh'],
  ['13', 'Nagaland'], ['14', 'Manipur'], ['15', 'Mizoram'], ['16', 'Tripura'],
  ['17', 'Meghalaya'], ['18', 'Assam'], ['19', 'West Bengal'], ['20', 'Jharkhand'],
  ['21', 'Odisha'], ['22', 'Chhattisgarh'], ['23', 'Madhya Pradesh'], ['24', 'Gujarat'],
  ['26', 'Dadra and Nagar Haveli and Daman and Diu'], ['27', 'Maharashtra'], ['29', 'Karnataka'],
  ['30', 'Goa'], ['31', 'Lakshadweep'], ['32', 'Kerala'], ['33', 'Tamil Nadu'],
  ['34', 'Puducherry'], ['35', 'Andaman and Nicobar Islands'], ['36', 'Telangana'],
  ['37', 'Andhra Pradesh'], ['38', 'Ladakh'],
];

const STATE_NAMES = STATES.map(([, name]) => name);
const STATE_CODE_BY_NAME = Object.fromEntries(STATES.map(([code, name]) => [name, code]));

module.exports = {
  SELLER_STATE,
  STATES,
  STATE_NAMES,
  STATE_CODE_BY_NAME,
  ROLES: { ADMIN: 'admin', SALES: 'sales' },
  UNITS: ['Pcs', 'Kg', 'Box'],
  WHOLE_NUMBER_UNITS: ['Pcs', 'Box'],
  GST_RATES: [0, 5, 12, 18, 28],
  ORDER_STATUS: { DRAFT: 'Draft', CONFIRMED: 'Confirmed', INVOICED: 'Invoiced', CANCELLED: 'Cancelled' },
  LEDGER_TYPES: { OPENING: 'OPENING', SALE: 'SALE', REVERSAL: 'REVERSAL' },
  TAX_TYPES: { INTRA: 'INTRA', INTER: 'INTER' },
  GSTIN_REGEX: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/,
};
