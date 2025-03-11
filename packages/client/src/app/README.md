# Metaflo Next.js App

## CSS Structure Best Practices

This app uses Next.js with the App Router. Here are the CSS best practices we follow:

### Global Styles

- All global styles are in `app/globals.css` which is imported in the root layout component
- Global styles include:
  - Base HTML element styles (body, html, etc.)
  - CSS variables in `:root`
  - Global utility classes

### Component-Specific Styles

We use CSS Modules for component-specific styling:

- Name format: `ComponentName.module.css`
- Import in component: `import styles from './ComponentName.module.css'`
- Usage in component: `className={styles.elementName}`
- Use camelCase for class names in CSS modules

### Third-Party CSS

- Import third-party CSS in the component that uses it
- For libraries used across multiple components, consider importing in the appropriate layout file

### CSS Naming Conventions

- Use camelCase for CSS module class names
- Use kebab-case for global CSS class names
- Be specific and descriptive with class names

### Tips for Debugging CSS Issues

1. Check that CSS files are imported correctly
2. Verify class names match between CSS and components
3. Inspect elements using browser dev tools
4. For global styles, check they're imported in the root layout
5. For component styles, ensure CSS modules are being used correctly

### CSS in Next.js App Router

- CSS imported in a layout is applied to all its children
- CSS imported in a page is only applied to that page
- CSS modules are scoped locally by default
- Global styles should be in globals.css, imported in root layout
