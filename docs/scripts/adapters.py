# Generates per-library adapter sections (chainable + mini). exec()'d by build-docs.py; uses P, S_, note.
def fill(t, d):
    for k, v in d.items(): t = t.replace('%' + k + '%', v)
    return t
def ind(t, n): return '\n'.join((' ' * n + l) if l else l for l in t.split('\n'))
MINI_IMPORT = "import { string, required, email as isEmail, pipe, toValidator } from 'valcore/mini';"
MINI_SCHEMA = "const validate = toValidator(\n  pipe(string(), required('Email is required'), isEmail('Enter a valid email')),\n);"
CHAIN_SCHEMA = "V.string().required().email()"

# ---- ecosystem scaffolds ----
def vue(l, mode):
    t = fill(l['tpl'], l['c' if mode == 'chain' else 'm'])
    if mode == 'chain':
        s = f"import {{ ref }} from 'vue';\nimport V from 'valcore';\n{l.get('imp','')}\nconst email = ref('');\nconst field = V.{l['h']}({CHAIN_SCHEMA}, email, {{ label: 'Email' }});"
    else:
        s = f"import {{ ref, computed }} from 'vue';\n{MINI_IMPORT}\n{l.get('imp','')}\n{MINI_SCHEMA}\n\nconst email = ref('');\nconst touched = ref(false);\nconst error = computed(() => (touched.value ? validate(email.value).error : null));"
    s = '\n'.join(x for x in s.split('\n') if x != '' or True)
    return f"<template>\n{ind(t,2)}\n</template>\n\n<script setup>\n{s.replace(chr(10)*2+chr(10),chr(10)*2)}\n</script>", 'vue'
def react(l, mode, pre=False):
    t = fill(l['tpl'], l['c' if mode == 'chain' else 'm'])
    hook = "import { useState } from 'preact/hooks';" if pre else "import { useState } from 'react';"
    if mode == 'chain':
        return f"{hook}\nimport V from 'valcore';\n{l.get('imp','')}\n\nexport function EmailField() {{\n  const [email, setEmail] = useState('');\n  const field = V.{l['h']}({CHAIN_SCHEMA}, email, {{ onChange: setEmail, label: 'Email' }});\n\n  return (\n{ind(t,4)}\n  );\n}}", 'jsx'
    return f"{hook}\n{MINI_IMPORT}\n{l.get('imp','')}\n\n{MINI_SCHEMA}\n\nexport function EmailField() {{\n  const [email, setEmail] = useState('');\n  const [touched, setTouched] = useState(false);\n  const error = touched ? validate(email).error : null;\n\n  return (\n{ind(t,4)}\n  );\n}}", 'jsx'
def angular(l, mode):
    t = fill(l['tpl'], {})
    mods = l['mods']
    if mode == 'chain':
        init = f"  field = V.{l['h']}({CHAIN_SCHEMA});\n  email = new FormControl('', [this.field.validatorFn()]);\n  get error() {{ return this.email.touched ? this.field.validate(this.email.value).error : null; }}"
        head = f"import V from 'valcore';"
    else:
        head = f"{MINI_IMPORT}\n\n{MINI_SCHEMA}\n\nconst miniValidator: ValidatorFn = (c) => {{\n  const r = validate(c.value);\n  return r.valid ? null : {{ valcore: r.error }};\n}};"
        init = "  email = new FormControl('', [miniValidator]);\n  get error() { return this.email.touched ? validate(this.email.value).error : null; }"
    extra = l.get('cls', '')
    return f"import {{ Component{', inject' if extra else ''} }} from '@angular/core';\nimport {{ FormControl, ReactiveFormsModule{', ValidatorFn' if mode=='mini' else ''} }} from '@angular/forms';\n{l.get('imp','')}\n{head}\n\n@Component({{\n  selector: 'app-email-field',\n  standalone: true,\n  imports: [ReactiveFormsModule{mods}],\n  template: `\n{ind(t,4)}\n  `,\n}})\nexport class EmailFieldComponent {{\n{init}{extra}\n}}", 'ts'
def svelte(l, mode):
    t = fill(l['tpl'], l['c' if mode == 'chain' else 'm'])
    if mode == 'chain': s = f"  import V from 'valcore';\n{l.get('imp','')}\n  const email = V.{l['h']}({CHAIN_SCHEMA});"
    else: s = f"  import {{ writable, derived }} from 'svelte/store';\n  {MINI_IMPORT}\n{l.get('imp','')}\n{ind(MINI_SCHEMA,2)}\n\n  const value = writable('');\n  const touched = writable(false);\n  const error = derived([value, touched], ([$v, $t]) => ($t ? validate($v).error : null));"
    return f"<script>\n{s}\n</script>\n\n{t}", 'svelte'
def solid(l, mode):
    t = fill(l['tpl'], l['c' if mode == 'chain' else 'm'])
    if mode == 'chain':
        return f"import {{ createSignal, Show }} from 'solid-js';\nimport V from 'valcore';\n{l.get('imp','')}\n\nexport function EmailField() {{\n  const field = V.{l['h']}({CHAIN_SCHEMA}, createSignal(''));\n\n  return (\n{ind(t,4)}\n  );\n}}", 'jsx'
    return f"import {{ createSignal, Show }} from 'solid-js';\n{MINI_IMPORT}\n{l.get('imp','')}\n\n{MINI_SCHEMA}\n\nexport function EmailField() {{\n  const [value, setValue] = createSignal('');\n  const [touched, setTouched] = createSignal(false);\n  const error = () => (touched() ? validate(value()).error : null);\n\n  return (\n{ind(t,4)}\n  );\n}}", 'jsx'
SC = {'vue': vue, 'react': react, 'angular': angular, 'svelte': svelte, 'solid': solid, 'preact': lambda l, m: react(l, m, True)}

# ---- token sets ----
VC = {'ER':'field.error','ERB':'!!field.error','BL':' @blur="field.validate(email)"','RULES':' :rules="field.rules"','VERR':'\n  :error="field.inputProps.error"\n  :error-messages="field.inputProps[\'error-messages\']"'}
VM = {'ER':'error','ERB':'!!error','BL':' @blur="touched = true"','RULES':' :rules="[(v) => { const r = validate(v); return r.valid || r.error; }]"','VERR':''}
RC = {'ER':'field.error','ERB':'!!field.error','CH':'field.onChange','BL':'field.onBlur'}
RM = {'ER':'error','ERB':'!!error','CH':'(e) => setEmail(e.target.value)','BL':'() => setTouched(true)'}
SVC = {'ER':'$email.error','ERB':'!!$email.error','IN':'on:input={(e) => email.set(e.currentTarget.value)}','BL':''}
SVM = {'ER':'$error','ERB':'!!$error','IN':'on:input={(e) => ($value = e.currentTarget.value)}','BL':' on:blur={() => ($touched = true)}'}
SOC = {'ER':'field.error','ERB':'!!field.error','VAL':'field.value','SET':'field.set','BL':''}
SOM = {'ER':'error()','ERB':'!!error()','VAL':'value()','SET':'setValue','BL':' onBlur={() => setTouched(true)}'}
def LB(eco, key, title, h, tpl, blurb, **kw):
    d = dict(eco=eco, key=key, title=title, h=h, tpl=tpl, blurb=blurb)
    c, m = {'vue':(VC,VM),'react':(RC,RM),'preact':(RC,RM),'svelte':(SVC,SVM),'solid':(SOC,SOM),'angular':({},{})}[eco]
    d['c'] = {**c, **kw.pop('cc', {})}; d['m'] = {**m, **kw.pop('mm', {})}; d.update(kw); return d
RI = lambda p: f"<input type=\"email\" value={{email}} onChange={{%CH%}} onBlur={{%BL%}} aria-invalid={{%ERB%}} />\n{{%ER% && <span role=\"alert\">{{%ER%}}</span>}}"
LIBS = [
 LB('vue','vue','Native inputs (core adapter)','forVue','<input v-model="email"%BL% />\n<span v-if="%ER%" role="alert">{{ %ER% }}</span>','The core adapter works with plain inputs and any library without a dedicated helper.'),
 LB('vue','vue-quasar','Quasar','quasar','<q-input v-model="email" label="Email" lazy-rules%RULES% />','Quasar validates through a `rules` array of functions that return `true` or an error string, which is exactly what the helper returns in `field.rules`. For whole forms, `presets.toRulesMap()` builds a rules map from an object schema.'),
 LB('vue','vue-vuetify','Vuetify','vuetify','<v-text-field v-model="email" label="Email"%RULES%%VERR% />','Vuetify accepts the same rule functions as Quasar and also exposes `error` and `error-messages` props, which the helper provides under `inputProps`.'),
 LB('vue','vue-primevue','PrimeVue','primevue','<InputText v-model="email" :invalid="%ERB%"%BL% />\n<Message v-if="%ER%" severity="error" size="small" variant="simple">{{ %ER% }}</Message>','PrimeVue inputs expose an `invalid` flag, so the adapter drives the invalid state and a `Message` renders the text.', imp="import InputText from 'primevue/inputtext';\nimport Message from 'primevue/message';"),
 LB('vue','vue-elementplus','Element Plus','elementPlus','<el-form-item label="Email" :error="%ER%">\n  <el-input v-model="email"%BL% />\n</el-form-item>','`el-form-item` accepts an external `error` string, so the adapter result is bound directly and Element Plus handles the styling.'),
 LB('vue','vue-nuxtui','Nuxt UI','nuxtUI','<UFormField label="Email" :error="%ER%">\n  <UInput v-model="email"%BL% />\n</UFormField>','`UFormField` shows the string passed to `error` beneath the input, so no extra markup is required.'),
 LB('vue','vue-antdesign','Ant Design Vue','antDesignVue','<a-form-item label="Email" :validate-status="%ERB% ? \'error\' : \'\'" :help="%ER%">\n  <a-input v-model:value="email"%BL% />\n</a-form-item>','Ant Design Vue controls feedback through `validate-status` and `help` on the form item.'),
 LB('vue','vue-reka','Reka UI','rekaUI','<Label for="email">Email</Label>\n<input id="email" v-model="email" :aria-invalid="%ERB%"%BL% />\n<p v-if="%ER%" role="alert">{{ %ER% }}</p>','Reka UI is headless, so you own the markup. The adapter supplies the error text and state; you bind them to ARIA attributes.', imp="import { Label } from 'reka-ui';"),
 LB('react','react','Native inputs (core adapter)','forReact',RI(0),'The core adapter returns `onChange`, `onBlur`, `inputProps` and `errorProps` for plain elements.'),
 LB('react','react-mui','MUI (Material UI)','mui','<TextField\n  label="Email"\n  value={email}\n  onChange={%CH%}\n  onBlur={%BL%}\n  error={%ERB%}\n  helperText={%ER%}\n/>','MUI\'s `TextField` takes `error` and `helperText`, which the helper exposes on `inputProps`.', imp="import TextField from '@mui/material/TextField';", cc={'ERB':'field.inputProps.error','ER':'field.inputProps.helperText'}),
 LB('react','react-shadcn','shadcn/ui','shadcn','<div className="grid gap-1.5">\n  <Label htmlFor="email">Email</Label>\n  <Input id="email" value={email} onChange={%CH%} onBlur={%BL%} aria-invalid={%ERB%} />\n  {%ER% && <p className="text-sm text-destructive">{%ER%}</p>}\n</div>','shadcn/ui components are copied into your project, so the adapter simply drives `aria-invalid` and the message text that your `Input` and `Label` already style.', imp="import { Input } from '@/components/ui/input';\nimport { Label } from '@/components/ui/label';"),
 LB('react','react-mantine','Mantine','mantine','<TextInput label="Email" value={email} onChange={%CH%} onBlur={%BL%} error={%ER%} />','Mantine inputs take an `error` prop (string or node) and render it under the field.', imp="import { TextInput } from '@mantine/core';"),
 LB('react','react-chakra','Chakra UI','chakra','<Field.Root invalid={%ERB%}>\n  <Field.Label>Email</Field.Label>\n  <Input value={email} onChange={%CH%} onBlur={%BL%} />\n  <Field.ErrorText>{%ER%}</Field.ErrorText>\n</Field.Root>','This uses the Chakra UI v3 `Field` API; on v2 swap in `FormControl`, `FormLabel` and `FormErrorMessage` with `isInvalid`.', imp="import { Field, Input } from '@chakra-ui/react';"),
 LB('react','react-antd','Ant Design','antd','<Form.Item label="Email" validateStatus={%ERB% ? \'error\' : \'\'} help={%ER%}>\n  <Input value={email} onChange={%CH%} onBlur={%BL%} />\n</Form.Item>','Ant Design reads feedback from `validateStatus` and `help` on `Form.Item`.', imp="import { Form, Input } from 'antd';"),
 LB('react','react-headlessui','Headless UI','headlessUI','<Field>\n  <Label>Email</Label>\n  <Input value={email} onChange={%CH%} onBlur={%BL%} invalid={%ERB%} />\n  {%ER% && <p role="alert">{%ER%}</p>}\n</Field>','Headless UI inputs accept an `invalid` flag and wire labels for you; the adapter supplies the state and text.', imp="import { Field, Input, Label } from '@headlessui/react';"),
 LB('react','react-radix','Radix UI','radix','<Form.Root>\n  <Form.Field name="email" serverInvalid={%ERB%}>\n    <Form.Label>Email</Form.Label>\n    <Form.Control value={email} onChange={%CH%} onBlur={%BL%} />\n    <Form.Message forceMatch={%ERB%}>{%ER%}</Form.Message>\n  </Form.Field>\n</Form.Root>','Radix Form lets you inject server-style errors with `serverInvalid` and `forceMatch`, which is the natural place for adapter output.', imp="import * as Form from '@radix-ui/react-form';"),
 LB('react','react-bootstrap','React-Bootstrap','reactBootstrap','<Form.Group controlId="email">\n  <Form.Label>Email</Form.Label>\n  <Form.Control type="email" value={email} onChange={%CH%} onBlur={%BL%} isInvalid={%ERB%} />\n  <Form.Control.Feedback type="invalid">{%ER%}</Form.Control.Feedback>\n</Form.Group>','React-Bootstrap shows `Feedback` when the control has `isInvalid` set.', imp="import Form from 'react-bootstrap/Form';"),
 LB('angular','angular','Native inputs (core adapter)','forAngular','<input type="email" [formControl]="email" [attr.aria-invalid]="!!error" />\n@if (error) { <span role="alert">{{ error }}</span> }','`forAngular` returns `validatorFn()`, `asyncValidatorFn()` and `groupValidatorFn()` for use with reactive forms.', mods=''),
 LB('angular','angular-material','Angular Material','angularMaterial','<mat-form-field>\n  <mat-label>Email</mat-label>\n  <input matInput [formControl]="email" />\n  @if (error) { <mat-error>{{ error }}</mat-error> }\n</mat-form-field>','`mat-error` displays under the field when the control is invalid and touched, so the validator marks the control and the template prints the message.', mods=', MatFormFieldModule, MatInputModule', imp="import { MatFormFieldModule } from '@angular/material/form-field';\nimport { MatInputModule } from '@angular/material/input';"),
 LB('angular','angular-primeng','PrimeNG','primeNG','<input pInputText [formControl]="email" [class.ng-invalid]="!!error" />\n@if (error) { <small class="p-error">{{ error }}</small> }','PrimeNG styles inputs by the Angular `ng-invalid` class, so the same validator drives both state and message.', mods=', InputTextModule', imp="import { InputTextModule } from 'primeng/inputtext';"),
 LB('angular','angular-ngzorro','NG-ZORRO','ngZorro','<nz-form-item>\n  <nz-form-label>Email</nz-form-label>\n  <nz-form-control [nzValidateStatus]="error ? \'error\' : \'\'" [nzErrorTip]="error ?? \'\'">\n    <input nz-input [formControl]="email" />\n  </nz-form-control>\n</nz-form-item>','NG-ZORRO takes the status and tip from the form control, which maps one-to-one onto the adapter output.', mods=', NzFormModule, NzInputModule', imp="import { NzFormModule } from 'ng-zorro-antd/form';\nimport { NzInputModule } from 'ng-zorro-antd/input';"),
 LB('angular','angular-cdk','Angular CDK','angularCDK','<input type="email" [formControl]="email" [attr.aria-invalid]="!!error" />\n@if (error) { <span role="alert">{{ error }}</span> }','The CDK has no form fields, so pair the validator with `LiveAnnouncer` to read errors aloud to screen-reader users.', mods='', imp="import { LiveAnnouncer } from '@angular/cdk/a11y';", cls="\n  private announcer = inject(LiveAnnouncer);\n  constructor() {\n    this.email.statusChanges.subscribe(() => {\n      if (this.error) this.announcer.announce(this.error, 'assertive');\n    });\n  }"),
 LB('svelte','svelte','Native inputs (core adapter)','forSvelte','<input type="email" %IN%%BL% aria-invalid={%ERB%} />\n{#if %ER%}<span role="alert">{%ER%}</span>{/if}','`forSvelte` returns a writable store with `set`, `update` and `setAsync`, so `$email.error` is reactive.'),
 LB('svelte','svelte-shadcn','shadcn-svelte','shadcnSvelte','<div class="grid gap-1.5">\n  <Label for="email">Email</Label>\n  <Input id="email" type="email" %IN%%BL% aria-invalid={%ERB%} />\n  {#if %ER%}<p class="text-sm text-destructive">{%ER%}</p>{/if}\n</div>','shadcn-svelte components live in your repo; the store drives `aria-invalid` and the message.', imp="  import { Input } from '$lib/components/ui/input';\n  import { Label } from '$lib/components/ui/label';"),
 LB('svelte','svelte-skeleton','Skeleton UI','skeleton','<label class="label">\n  <span>Email</span>\n  <input class="input" class:input-error={%ERB%} type="email" %IN%%BL% />\n  {#if %ER%}<p class="text-error-500 text-sm">{%ER%}</p>{/if}\n</label>','Skeleton styles fields with Tailwind utility classes, so toggle the error class from the store.'),
 LB('svelte','svelte-flowbite','Flowbite Svelte','flowbiteSvelte','<Label for="email" color={%ERB% ? \'red\' : \'gray\'}>Email</Label>\n<Input id="email" type="email" color={%ERB% ? \'red\' : \'base\'} %IN%%BL% />\n{#if %ER%}<Helper color="red">{%ER%}</Helper>{/if}','Flowbite Svelte inputs take a `color` prop and a `Helper` component for the message.', imp="  import { Input, Label, Helper } from 'flowbite-svelte';"),
 LB('svelte','svelte-bitsui','Bits UI','bitsUI','<Label.Root for="email">Email</Label.Root>\n<input id="email" type="email" %IN%%BL% aria-invalid={%ERB%} />\n{#if %ER%}<p role="alert">{%ER%}</p>{/if}','Bits UI is headless, so the store output goes straight onto your own markup and ARIA attributes.', imp="  import { Label } from 'bits-ui';"),
 LB('solid','solid','Native inputs (core adapter)','forSolid','<input type="email" value={%VAL%} onInput={(e) => %SET%(e.currentTarget.value)}%BL% aria-invalid={%ERB%} />\n<Show when={%ER%}><span role="alert">{%ER%}</span></Show>','`forSolid` wraps a signal and returns reactive accessors alongside validation.'),
 LB('solid','solid-parkui','Park UI','parkUI','<Field.Root invalid={%ERB%}>\n  <Field.Label>Email</Field.Label>\n  <Field.Input value={%VAL%} onInput={(e) => %SET%(e.currentTarget.value)}%BL% />\n  <Field.ErrorText>{%ER%}</Field.ErrorText>\n</Field.Root>','Park UI\'s `Field` shows its error text when `invalid` is true.', imp="import { Field } from '~/components/ui/field';"),
 LB('solid','solid-kobalte','Kobalte','kobalte','<TextField value={%VAL%} onChange={%SET%} validationState={%ERB% ? \'invalid\' : \'valid\'}>\n  <TextField.Label>Email</TextField.Label>\n  <TextField.Input type="email"%BL% />\n  <TextField.ErrorMessage>{%ER%}</TextField.ErrorMessage>\n</TextField>','Kobalte derives ARIA wiring from `validationState`, so bind it to the adapter result.', imp="import { TextField } from '@kobalte/core/text-field';"),
 LB('solid','solid-corvu','corvu','corvu','<Dialog open={open()} onOpenChange={setOpen}>\n  <Dialog.Trigger>Subscribe</Dialog.Trigger>\n  <Dialog.Portal>\n    <Dialog.Overlay />\n    <Dialog.Content>\n      <input value={%VAL%} onInput={(e) => %SET%(e.currentTarget.value)}%BL% aria-invalid={%ERB%} />\n      <Show when={%ER%}><span role="alert">{%ER%}</span></Show>\n    </Dialog.Content>\n  </Dialog.Portal>\n</Dialog>','corvu provides unstyled overlays such as dialogs, so the usual pattern is validating content inside the overlay before it closes.', imp="import Dialog from 'corvu/dialog';\nconst [open, setOpen] = createSignal(false);"),
 LB('solid','solid-suid','SUID','suid','<TextField label="Email" value={%VAL%} onChange={(e) => %SET%(e.currentTarget.value)}%BL% error={%ERB%} helperText={%ER%} />','SUID mirrors the MUI API, so `error` and `helperText` are the props to bind.', imp="import TextField from '@suid/material/TextField';"),
 LB('preact','preact','Preact','forPreact',RI(0),'`forPreact` has the same call shape as `forReact`, but you import hooks from `preact/hooks`.'),
]
ST = {'vue':('a `ref`','the template reads `error` and the `blur` handler triggers validation'),'react':('`useState` state','the component re-renders with the new `error` after each change or blur'),'preact':('`useState` state','the component re-renders with the new `error` after each change or blur'),'angular':('a `FormControl`','the template prints `error`, which the getter recomputes once the control is touched'),'svelte':('a store','`$`-prefixed store access keeps the template in sync with the error'),'solid':('a signal','the error accessor is read inside JSX, so only the message updates')}
def section(l):
    fn = SC[l['eco']]; h = l['h']
    cs, cl = fn(l, 'chain'); ms, ml = fn(l, 'mini')
    st, how = ST[l['eco']]
    kind = 'core adapter' if h.startswith('for') else 'named helper'
    return (f"{l['blurb']}\n\n**Chainable build.** The schema `V.string().required().email()` is created once. It is handed to the `V.{h}` {kind} together with {st}; the helper returns a controller exposing `error`, `valid`, `validate()` and `validateAsync()` shaped for this setup. In the example, {how}. Because the helper comes from the main `valcore` package, this version supports every chainable feature, such as `V.ref()` and `when()`.\n\n```{cl}\n{cs}\n```\n\n"
            f"**Mini build.** The mini build has no framework helpers. Instead, `pipe()` composes the rules and `toValidator()` turns them into a plain function that returns the usual result object. The example keeps a `touched` flag so the error only appears after the user interacts, then computes `error` from `validate(value)`. Wire it into {l['title'] if not l['title'].startswith('Native') else 'the framework'} the same way as the chainable version, and nothing but the functions you import is added to your bundle:\n\n```{ml}\n{ms}\n```\n\n"
            + note('info', f"Both versions run the same rules and produce the same <code>{{ valid, error, errors, details, value }}</code> result. Choose the mini build when bundle size matters and you do not need cross-field references or the other chainable-only features."))
for l in LIBS:
    body_md = section(l)
    if l['key'] in ('vue','react','angular','svelte','solid'):
        P[l['key']] = (P[l['key']][0], P[l['key']][1], P[l['key']][2] + '\n\n## Core adapter, chainable and mini\n\n' + body_md)
    else:
        P[l['key']] = (l['title'], l['blurb'], body_md)
HOW = '\n\n' + note('info', 'Every adapter exposes <code>error</code>, <code>errors</code>, <code>valid</code>, <code>validate(v)</code> and <code>validateAsync(v)</code>. Library helpers are thin wrappers that shape props, error text and ARIA attributes for that library.')
P['alpine'] = (P['alpine'][0], P['alpine'][1], P['alpine'][2] + HOW + '\n\n**Mini build** — no adapter needed:\n\n```html\n<script type="module">\n  ' + MINI_IMPORT.replace('\n','\n  ') + '\n  ' + MINI_SCHEMA.replace('\n','\n  ') + '\n\n  window.emailField = () => ({\n    value: \'\',\n    touched: false,\n    get error() { return this.touched ? validate(this.value).error : null; },\n  });\n</script>\n\n<div x-data="emailField()">\n  <input type="email" x-model="value" @blur="touched = true" :aria-invalid="!!error" />\n  <span x-text="error" role="alert"></span>\n</div>\n```')
P['vanilla'] = (P['vanilla'][0], P['vanilla'][1], P['vanilla'][2] + '\n\n**Mini build** — no adapter needed:\n\n```html\n<input id="email" type="email" />\n<span id="email-error" role="alert"></span>\n<script type="module">\n  ' + MINI_IMPORT.replace('\n','\n  ') + '\n  ' + MINI_SCHEMA.replace('\n','\n  ') + '\n\n  const input = document.getElementById(\'email\');\n  const out = document.getElementById(\'email-error\');\n  input.addEventListener(\'blur\', () => {\n    const r = validate(input.value);\n    input.setAttribute(\'aria-invalid\', String(!r.valid));\n    input.setAttribute(\'aria-describedby\', \'email-error\');\n    out.textContent = r.error ?? \'\';\n  });\n</script>\n```')
