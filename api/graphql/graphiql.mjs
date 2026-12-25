// A GraphiQL explorer, served at GET /api/graphql to browsers. The scripts come from a pinned CDN
// build so the API itself keeps a single runtime dependency (graphql).
export function graphiqlPage() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Daymark GraphQL</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/graphiql@3.9.0/graphiql.min.css" />
<style>body{margin:0;height:100vh}#app{height:100vh}</style>
</head>
<body>
<div id="app">Loading GraphiQL...</div>
<script crossorigin src="https://cdn.jsdelivr.net/npm/react@18.3.1/umd/react.production.min.js"></script>
<script crossorigin src="https://cdn.jsdelivr.net/npm/react-dom@18.3.1/umd/react-dom.production.min.js"></script>
<script crossorigin src="https://cdn.jsdelivr.net/npm/graphiql@3.9.0/graphiql.min.js"></script>
<script>
  const fetcher = GraphiQL.createFetcher({ url: location.pathname });
  const defaultQuery = "# Sign in with the login mutation, then add a header:\\n# { \\"Authorization\\": \\"Bearer <token>\\" }\\n\\nmutation SignIn {\\n  login(input: { email: \\"demo@daymark.app\\", password: \\"daymark-demo\\" }) {\\n    token\\n    user { name }\\n  }\\n}\\n";
  ReactDOM.createRoot(document.getElementById("app")).render(
    React.createElement(GraphiQL, { fetcher, defaultQuery, defaultEditorToolsVisibility: true }),
  );
</script>
</body>
</html>`;
}
