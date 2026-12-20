# Publish ProjectHub

## Public portfolio preview on GitHub Pages

The docs directory is ready. No build step or credentials are needed for visitors. The preview is a read-only snapshot of six synthetic projects. Filters, detail pages and role switching run in the browser. Deadlines and overdue flags describe the snapshot when generated. Changes made on your computer never sync.

1. Sign in at https://github.com/new and create an empty public repository called ProjectHub. Leave the README, license and gitignore checkboxes clear.
2. Extract ProjectHub-GitHub.zip. Open the extracted folder. In the new GitHub repository click uploading an existing file. Drag the contents into the page, including the docs folder. Do not drag the surrounding folder or ZIP. Confirm package.json, README.md and docs/index.html appear at the correct levels. Commit to main.
3. Open Settings → Pages. Under Build and deployment select Deploy from a branch, main and /docs. Save. Check Actions for the Pages deployment. Open Visit site once it finishes.
4. Copy the resulting URL into the repository About → Website field and your resume. Test from a signed-out browser. The usual URL is https://YOUR-USERNAME.github.io/ProjectHub/
5. To refresh sample data after code changes run npm ci, node preview/build.js and node preview/test.js using Chrome. Commit the refreshed docs directory. The generator always creates a separate synthetic database.

Public source is visible to everyone. Never add .env, data, local uploads, the original ZIP or node_modules. Review any future commits before pushing.

## Optional full Express demo on Render

Use a separate test service for interactive demonstrations. From https://dashboard.render.com choose New → Blueprint and connect this GitHub repository. Review render.yaml, choose a unique service name if needed and supply a new random DEMO_PASSWORD (16–64 ASCII characters) when prompted. Keep it private. Confirm the selected service is Free before applying. The service runs the seed before startup. Render provides PORT and RENDER_EXTERNAL_URL. Check /api/health on the generated onrender.com domain. Use the demo email addresses from README with the password you set.

This optional server has public student signup, shared demo credentials and file uploads. Anyone with the shared password can access admin. Keep the password private, use only synthetic data, and take down the service after supervised demos. Free storage is temporary and resets on restarts, redeployments or idle spin-down. The public GitHub Pages link remains independent. No hosted deployment has been verified.

Official references

- https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
- https://render.com/docs/blueprint-spec
- https://render.com/docs/free
