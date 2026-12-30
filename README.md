# jonspalding.com

Jon Spalding's personal website, built with Jekyll and published by GitHub Pages from `main`.

- **Add a project:** add an entry to `_data/projects.yml`.
- **Add an astrophoto (on a Mac):** run `bin/add-photo "path/to/photo.jpg" short-name`, then fill in the new entry in `_data/photos.yml`.
- **Update the resume:** edit `_data/resume.yml`.
- **Change the top bar or footer links:** edit `_data/nav.yml` or `_data/footer.yml`.
- **Add a page:** create `name/index.md` with this at the top, then write in Markdown. It appears at `/name/`.

  ```
  ---
  layout: page
  title: Page title
  description: One sentence for search results.
  ---
  ```

Styles, scripts and images are in `assets/`. Page templates are in `_layouts/` and `_includes/`.
