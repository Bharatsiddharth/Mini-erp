const ApiError = require('../utils/ApiError');

// validate(schema, 'body' | 'query'): replaces the input with the cleaned value or raises a 400.
module.exports = (schema, source = 'body') => (req, res, next) => {
  const { value, error } = schema.validate(req[source], { abortEarly: false, stripUnknown: true, convert: true });
  if (error) {
    const details = error.details.map((d) => ({ field: d.path.join('.'), message: d.message.replace(/"/g, '') }));
    return next(new ApiError(400, 'Validation failed', details));
  }
  req[source] = value;
  next();
};
