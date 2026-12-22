/**
 * Valcore — ready-made field & form presets.
 * Built on the public chainable API.
 */

export function createPresets(V) {
  const email = V.string().required('Email is required').email('Please enter a valid email').label('Email');
  const password = V.string().required('Password is required').password(8).label('Password');
  const fullName = V.string()
    .required('Full name is required')
    .words({ min: 2, max: 4 }).min(2).max(30)
    .wordPattern(/^[A-Za-z][A-Za-z'-]*$/, 'Names may only contain letters, hyphens, and apostrophes')
    .label('Full name');
  const firstName = V.string().required('First name is required').min(2).max(30).label('First name');
  const lastName  = V.string().required('Last name is required').min(2).max(30).label('Last name');
  const username  = V.string().required('Username is required').min(3).max(20).alphanum().label('Username');
  const age       = V.number().required('Age is required').integer().min(18, 'You must be at least 18 years old').max(120).label('Age');
  const role      = V.string().required('Role is required').valid('user', 'admin').label('Role');
  const phone     = V.string().required('Phone is required').pattern(/^\+?\d{7,15}$/, 'Please enter a valid phone number').label('Phone');
  const url       = V.string().url('Please enter a valid URL').label('Website');
  const uuid      = V.string().required().uuid('Please enter a valid UUID').label('ID');
  const website   = V.string().url('Please enter a valid URL').label('Website');
  const notes     = V.string().max(500, 'Notes must be at most 500 characters').label('Notes');
  const slug      = V.string().required().min(2).max(80).pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase words separated by hyphens').label('Slug');
  const token     = V.string().required().min(16, 'Token is too short').label('Token');
  const pin       = V.string().required().pattern(/^\d{4,8}$/, 'PIN must be 4–8 digits').label('PIN');
  const otp       = V.string().required().pattern(/^\d{6}$/, 'Code must be 6 digits').label('Verification code');
  const dob       = V.date().required('Date of birth is required').past('Date of birth must be in the past').label('Date of birth');
  const country   = V.string().required().min(2).label('Country');
  const postalCode = V.string().required().min(3).max(10).alphanum().label('Postal code');
  const addressLine = V.string().required().min(5).max(120).label('Address');
  const city      = V.string().required().min(2).max(60).wordPattern(/^[A-Za-z .'-]+$/, 'Invalid city name').label('City');
  const state     = V.string().min(2).max(60).label('State / Province');
  const terms     = V.boolean().truthy(true, 'true').required('You must accept the terms').label('Terms');

  const fields = {
    email, password, fullName, firstName, lastName,
    username, age, role, phone, url, uuid, website, notes,
    slug, token, pin, otp, dob, country, postalCode,
    addressLine, city, state, terms,
  };

  const loginForm = (o = {}) => V.object({
    email: fields.email,
    password: V.string().required('Password is required').min(1, 'Password is required').label('Password'),
    ...o,
  }).strict();
  const registerForm = (o = {}) => V.object({
    fullName: fields.fullName, email: fields.email, password: fields.password,
    confirm: V.string().required('Please confirm your password').custom((v, ctx) => v === ctx.parent.password || 'Passwords do not match').label('Confirm password'),
    age: fields.age, role: fields.role, terms: fields.terms, ...o,
  }).abortEarly(false).strict();
  const signupForm = (o = {}) => registerForm(o);
  const resetPasswordForm = (o = {}) => V.object({ email: fields.email, ...o }).strict();
  const changePasswordForm = (o = {}) => V.object({
    current: V.string().required('Current password is required').label('Current password'),
    password: fields.password,
    confirm: V.string().required('Please confirm your password').custom((v, ctx) => v === ctx.parent.password || 'Passwords do not match').label('Confirm password'),
    ...o,
  }).abortEarly(false).strict();
  const profileForm = (o = {}) => V.object({
    fullName: fields.fullName, email: fields.email, phone: fields.phone, website: fields.website, notes: fields.notes, ...o,
  }).strict();
  const addressForm = (o = {}) => V.object({
    addressLine: fields.addressLine, city: fields.city, state: fields.state, postalCode: fields.postalCode, country: fields.country, ...o,
  }).abortEarly(false).strict();
  const contactForm = (o = {}) => V.object({
    name: fields.fullName, email: fields.email,
    subject: V.string().required().min(2).max(120).label('Subject'),
    message: V.string().required().min(10, 'Message must be at least 10 characters').max(2000).label('Message'),
    ...o,
  }).abortEarly(false).strict();
  const otpForm = (o = {}) => V.object({ otp: fields.otp, ...o }).strict();
  const twoFactorForm = (o = {}) => V.object({ otp: fields.otp, remember: V.boolean().optional().label('Remember this device'), ...o }).strict();
  const checkoutForm = (o = {}) => V.object({
    fullName: fields.fullName, email: fields.email, phone: fields.phone,
    cardNumber: V.string().required('Card number is required').creditCard('Invalid card number').label('Card number'),
    cardExpiry: V.string().required('Expiry is required').pattern(/^(0[1-9]|1[0-2])\/\d{2}$/, 'Use MM/YY').label('Expiry'),
    cardCvc: V.string().required('CVC is required').pattern(/^\d{3,4}$/, 'CVC must be 3–4 digits').label('CVC'),
    addressLine: fields.addressLine, city: fields.city, postalCode: fields.postalCode, country: fields.country,
    ...o,
  }).abortEarly(false).strict();
  const apiKeyForm = (o = {}) => V.object({
    label: V.string().required().min(2).max(40).label('Label'),
    token: fields.token,
    expiresAt: V.date().optional().future('Expiry must be in the future').label('Expires at'),
    ...o,
  }).strict();

  const toRulesMap = (shapeOrSchema) => {
    const map = {};
    const shape = shapeOrSchema && shapeOrSchema._shape ? shapeOrSchema._shape : shapeOrSchema;
    for (const key of Object.keys(shape)) map[key] = V.rules(shape[key]);
    return map;
  };
  const toAsyncRulesMap = (shapeOrSchema) => {
    const map = {};
    const shape = shapeOrSchema && shapeOrSchema._shape ? shapeOrSchema._shape : shapeOrSchema;
    for (const key of Object.keys(shape)) map[key] = V.rulesAsync(shape[key]);
    return map;
  };

  const userShape = () => ({
    email: fields.email, password: fields.password, fullName: fields.fullName,
    age: fields.age, role: fields.role,
  });
  const userForm = (o = {}) => V.object({ ...userShape(), ...o }).strict();

  return {
    ...fields,
    loginForm, registerForm, signupForm, resetPasswordForm,
    changePasswordForm, profileForm, addressForm, contactForm,
    otpForm, twoFactorForm, checkoutForm, apiKeyForm,
    userShape, userForm, toRulesMap, toAsyncRulesMap,
  };
}
