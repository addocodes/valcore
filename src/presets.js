/**
 * Valcore — ready-made field & form presets.
 * Zero dependencies. Built on the public chainable API.
 *
 * Two kinds of presets:
 *   1. Field presets — plain schema objects (e.g. `presets.email`)
 *   2. Form presets — functions that return a full ObjectSchema
 *      (e.g. `presets.loginForm()` → V.object({...}).strict())
 *
 * Presets are imported in `src/index.js` and exposed as `V.presets`
 * AND as direct named exports from `valcore`.
 *
 * The factory `createPresets(V)` receives the V instance so presets
 * live outside the core and are 100% testable without cycles.
 */

export function createPresets(V) {
  /* -------- common field presets -------- */

  const email = V.string().required('Email is required').email('Please enter a valid email').label('Email');

  const password = V.string().required('Password is required').password(8).label('Password');

  const fullName = V.string()
    .required('Full name is required')
    .words({ min: 2, max: 4 })
    .min(2)
    .max(30)
    .wordPattern(/^[A-Za-z][A-Za-z'-]*$/, 'Names may only contain letters, hyphens, and apostrophes')
    .label('Full name');

  const firstName = V.string()
    .required('First name is required')
    .min(2).max(30)
    .wordPattern(/^[A-Za-z][A-Za-z'-]*$/, 'Invalid characters in first name')
    .label('First name');

  const lastName = V.string()
    .required('Last name is required')
    .min(2).max(30)
    .wordPattern(/^[A-Za-z][A-Za-z'-]*$/, 'Invalid characters in last name')
    .label('Last name');

  const username = V.string()
    .required('Username is required')
    .min(3, 'Username must be at least 3 characters')
    .max(20, 'Username must be at most 20 characters')
    .alphanum()
    .label('Username');

  const age = V.number()
    .required('Age is required')
    .integer()
    .min(18, 'You must be at least 18 years old')
    .max(120, 'Please enter a valid age')
    .label('Age');

  const role = V.string()
    .required('Role is required')
    .valid('user', 'admin')
    .label('Role');

  const phone = V.string()
    .required('Phone is required')
    .pattern(/^\+?\d{7,15}$/, 'Please enter a valid phone number')
    .label('Phone');

  const url = V.string()
    .url('Please enter a valid URL')
    .label('Website');

  const uuid = V.string()
    .required()
    .uuid('Please enter a valid UUID')
    .label('ID');

  const website = V.string()
    .url('Please enter a valid URL')
    .label('Website');

  const notes = V.string()
    .max(500, 'Notes must be at most 500 characters')
    .label('Notes');

  const slug = V.string()
    .required()
    .min(2).max(80)
    .pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase words separated by hyphens')
    .label('Slug');

  const token = V.string()
    .required()
    .min(16, 'Token is too short')
    .label('Token');

  const pin = V.string()
    .required()
    .pattern(/^\d{4,8}$/, 'PIN must be 4–8 digits')
    .label('PIN');

  const otp = V.string()
    .required()
    .pattern(/^\d{6}$/, 'Code must be 6 digits')
    .label('Verification code');

  const dob = V.date()
    .required('Date of birth is required')
    .past('Date of birth must be in the past')
    .label('Date of birth');

  const country = V.string()
    .required()
    .min(2, 'Please select a country')
    .label('Country');

  const postalCode = V.string()
    .required()
    .min(3).max(10)
    .alphanum()
    .label('Postal code');

  const addressLine = V.string()
    .required()
    .min(5, 'Please enter a complete address')
    .max(120)
    .label('Address');

  const city = V.string()
    .required()
    .min(2).max(60)
    .wordPattern(/^[A-Za-z .'-]+$/, 'Invalid city name')
    .label('City');

  const state = V.string()
    .min(2).max(60)
    .label('State / Province');

  const terms = V.boolean()
    .truthy(true, 'true')
    .required('You must accept the terms')
    .label('Terms');

  /* -------- field-preset bundle -------- */
  const fields = {
    email, password, fullName, firstName, lastName,
    username, age, role, phone, url, uuid, website, notes,
    slug, token, pin, otp, dob, country, postalCode,
    addressLine, city, state, terms,
  };

  /* -------- whole-form presets -------- */

  function loginForm(overrides = {}) {
    const shape = {
      email: fields.email,
      password: V.string().required('Password is required').min(1, 'Password is required').label('Password'),
      ...overrides,
    };
    return V.object(shape).strict();
  }

  function registerForm(overrides = {}) {
    const shape = {
      fullName: fields.fullName,
      email: fields.email,
      password: fields.password,
      confirm: V.string()
        .required('Please confirm your password')
        .custom((v, ctx) => v === ctx.parent.password || 'Passwords do not match')
        .label('Confirm password'),
      age: fields.age,
      role: fields.role,
      terms: fields.terms,
      ...overrides,
    };
    return V.object(shape).abortEarly(false).strict();
  }

  function signupForm(overrides = {}) {
    return registerForm(overrides);
  }

  function resetPasswordForm(overrides = {}) {
    const shape = {
      email: fields.email,
      ...overrides,
    };
    return V.object(shape).strict();
  }

  function changePasswordForm(overrides = {}) {
    const shape = {
      current: V.string().required('Current password is required').label('Current password'),
      password: fields.password,
      confirm: V.string()
        .required('Please confirm your password')
        .custom((v, ctx) => v === ctx.parent.password || 'Passwords do not match')
        .label('Confirm password'),
      ...overrides,
    };
    return V.object(shape).abortEarly(false).strict();
  }

  function profileForm(overrides = {}) {
    const shape = {
      fullName: fields.fullName,
      email: fields.email,
      phone: fields.phone,
      website: fields.website,
      notes: fields.notes,
      ...overrides,
    };
    return V.object(shape).strict();
  }

  function addressForm(overrides = {}) {
    const shape = {
      addressLine: fields.addressLine,
      city: fields.city,
      state: fields.state,
      postalCode: fields.postalCode,
      country: fields.country,
      ...overrides,
    };
    return V.object(shape).abortEarly(false).strict();
  }

  function contactForm(overrides = {}) {
    const shape = {
      name: fields.fullName,
      email: fields.email,
      subject: V.string().required().min(2).max(120).label('Subject'),
      message: V.string().required().min(10, 'Message must be at least 10 characters').max(2000).label('Message'),
      ...overrides,
    };
    return V.object(shape).abortEarly(false).strict();
  }

  function otpForm(overrides = {}) {
    const shape = {
      otp: fields.otp,
      ...overrides,
    };
    return V.object(shape).strict();
  }

  function twoFactorForm(overrides = {}) {
    const shape = {
      otp: fields.otp,
      remember: V.boolean().optional().label('Remember this device'),
      ...overrides,
    };
    return V.object(shape).strict();
  }

  function checkoutForm(overrides = {}) {
    const shape = {
      fullName: fields.fullName,
      email: fields.email,
      phone: fields.phone,
      cardNumber: V.string().required('Card number is required').creditCard('Invalid card number').label('Card number'),
      cardExpiry: V.string().required('Expiry is required').pattern(/^(0[1-9]|1[0-2])\/\d{2}$/, 'Use MM/YY').label('Expiry'),
      cardCvc: V.string().required('CVC is required').pattern(/^\d{3,4}$/, 'CVC must be 3–4 digits').label('CVC'),
      addressLine: fields.addressLine,
      city: fields.city,
      postalCode: fields.postalCode,
      country: fields.country,
      ...overrides,
    };
    return V.object(shape).abortEarly(false).strict();
  }

  function apiKeyForm(overrides = {}) {
    const shape = {
      label: V.string().required().min(2).max(40).label('Label'),
      token: fields.token,
      expiresAt: V.date().optional().future('Expiry must be in the future').label('Expires at'),
      ...overrides,
    };
    return V.object(shape).strict();
  }

  /* -------- Quasar / Vuetify rules helper -------- */

  /**
   * Turn a shape or schema into a map of framework rule functions.
   * @example
   *   const user = V.presets.userShape();             // shape object
   *   const qRules = V.presets.toRulesMap(user);     // { email: [...], password: [...] }
   */
  function toRulesMap(shapeOrSchema) {
    const map = {};
    const shape = shapeOrSchema && shapeOrSchema._shape ? shapeOrSchema._shape : shapeOrSchema;
    for (const key of Object.keys(shape)) {
      map[key] = V.rules(shape[key]);
    }
    return map;
  }

  function toAsyncRulesMap(shapeOrSchema) {
    const map = {};
    const shape = shapeOrSchema && shapeOrSchema._shape ? shapeOrSchema._shape : shapeOrSchema;
    for (const key of Object.keys(shape)) {
      map[key] = V.rulesAsync(shape[key]);
    }
    return map;
  }

  /* -------- the "user" shape you asked about -------- */

  function userShape() {
    return {
      email:    fields.email,
      password: fields.password,
      fullName: fields.fullName,
      age:      fields.age,
      role:     fields.role,
    };
  }

  function userForm(overrides = {}) {
    return V.object({ ...userShape(), ...overrides }).strict();
  }

  /* -------- public surface -------- */
  return {
    // fields
    ...fields,

    // forms
    loginForm,
    registerForm,
    signupForm,
    resetPasswordForm,
    changePasswordForm,
    profileForm,
    addressForm,
    contactForm,
    otpForm,
    twoFactorForm,
    checkoutForm,
    apiKeyForm,
    userShape,
    userForm,

    // rule helpers
    toRulesMap,
    toAsyncRulesMap,
  };
}
