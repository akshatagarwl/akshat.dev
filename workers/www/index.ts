// www.akshat.dev only: permanently redirect every request to the same path and query on the apex domain.
export default {
  fetch(request: Request): Response {
    const url = new URL(request.url);
    return Response.redirect(`https://akshat.dev${url.pathname}${url.search}`, 301);
  },
};
