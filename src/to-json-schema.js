/**
 * Valcore — JSON Schema (draft 2020-12 subset) converter.
 * Walks a schema instance's internal rule metadata.
 */

function rulesToJson(schema) {
  const out = {};
  const rules = schema._rules || [];

  for (const r of rules) {
    switch (r.name) {
      case 'min':
        if (schema._type === 'number') out.minimum = r._meta?.n ?? r._meta?.value;
        else if (schema._type === 'string') out.minLength = r._meta?.n ?? r._meta?.value;
        else if (schema._type === 'array') out.minItems = r._meta?.n ?? r._meta?.value;
        break;
      case 'max':
        if (schema._type === 'number') out.maximum = r._meta?.n ?? r._meta?.value;
        else if (schema._type === 'string') out.maxLength = r._meta?.n ?? r._meta?.value;
        else if (schema._type === 'array') out.maxItems = r._meta?.n ?? r._meta?.value;
        break;
      case 'greater':
        if (schema._type === 'number') out.exclusiveMinimum = r._meta?.n ?? r._meta?.value;
        break;
      case 'less':
        if (schema._type === 'number') out.exclusiveMaximum = r._meta?.n ?? r._meta?.value;
        break;
      case 'length':
        if (schema._type === 'string') {
          out.minLength = r._meta?.n;
          out.maxLength = r._meta?.n;
        } else if (schema._type === 'array') {
          out.minItems = r._meta?.n;
          out.maxItems = r._meta?.n;
        }
        break;
      case 'integer':
        out.type = 'integer';
        break;
      case 'multiple':
        out.multipleOf = r._meta?.n;
        break;
      case 'pattern':
        out.pattern = r._meta?.re?.source;
        break;
      case 'email':
        out.format = 'email';
        break;
      case 'url':
        out.format = 'uri';
        break;
      case 'uri':
        out.format = 'uri';
        break;
      case 'uuid':
        out.format = 'uuid';
        break;
      case 'ip':
        out.format = 'ipv4';
        break;
      case 'domain':
        out.format = 'hostname';
        break;
      case 'valid':
        out.enum = [...(r._meta?.values || [])];
        break;
      case 'unique':
        out.uniqueItems = true;
        break;
      case 'items':
        out.items = schema._itemSchema
          ? schema._itemSchema.toJSONSchema()
          : {};
        break;
      case 'orderedItems':
        out.prefixItems = (schema._orderedSchemas || []).map((s) =>
          s.toJSONSchema()
        );
        break;
    }
  }

  if (schema._type === 'string') {
    if (!out.type) out.type = 'string';
  } else if (schema._type === 'number') {
    if (!out.type) out.type = 'number';
  } else if (schema._type === 'boolean') {
    out.type = 'boolean';
  } else if (schema._type === 'date') {
    out.type = 'string';
    out.format = out.format || 'date-time';
  } else if (schema._type === 'array') {
    if (!out.type) out.type = 'array';
    if (!out.items) out.items = {};
  } else if (schema._type === 'object') {
    out.type = 'object';
    const props = {};
    const required = [];
    for (const key of Object.keys(schema._shape || {})) {
      const child = schema._shape[key];
      props[key] = child.toJSONSchema();
      if (child._required) required.push(key);
    }
    out.properties = props;
    if (required.length) out.required = required;
    if (schema._strictUnknown) out.additionalProperties = false;
  } else if (schema._type === 'any') {
    // no type constraint
  } else if (schema._type === 'alternatives') {
    out.anyOf = (schema._alternatives || []).map((s) => s.toJSONSchema());
  }

  if (schema._allowNull && out.type && typeof out.type === 'string') {
    out.type = [out.type, 'null'];
  }

  if (schema._hasDefault) out.default = schema._default;

  return out;
}

function toJSONSchema() {
  return rulesToJson(this);
}

module.exports = { toJSONSchema, rulesToJson };
