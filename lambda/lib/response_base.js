const buildResponse = (statusCode, body, extraHeaders, extraField) => {
  return {
    statusCode: statusCode,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Credentials": true,
      ...extraHeaders,
    },
    body: JSON.stringify(body),
    ...extraField,
  }
}

module.exports = {
  buildResponse,
}