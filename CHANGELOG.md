# Changelog

All notable changes to this project will be documented in this file.

### 1.12.6

#### Fixed

- "Loading.." no longer gets stuck: failed loads retry silently with backoff, and a failed initial boot no longer blocks the menu
- A failed refresh keeps the previous cached snapshot instead of leaving the menu empty
- Hydration retries once when the catalog revision changes mid-load
- Revisions are unique even when invalidated and re-minted within the same second
- REST requests no longer mint a new revision; a missing revision returns `409 all_sites_menu_revision_expired`, and the menu shows "reload the page" instead of retrying or serving a stale snapshot
- Only one site submenu is open at a time, and a mouse-clicked item closes when the pointer leaves
- The search filter is re-applied to sites loaded after typing
- Keyboard: Tab is no longer trapped; submenus open on focus, close on blur or Escape, and expose `aria-expanded`
- Menu height overrides are cleared when the viewport drops below desktop width
- The deactivation hook is registered at file scope, so the revision is also cleared for WP-CLI deactivation

#### Changed

- The REST "end of list" response is now `done` (the client still accepts the legacy `unobserve`)
- Paging stops after a short page, saving one empty request
- The site count for the search threshold is computed lazily with a single count query
- Removed the unused `data-revision` span, the legacy `IndexedDB` class (`db.js`) and `loadSites()`

#### Added

- PHP test harness (PHPUnit + Brain Monkey): `composer test`

### 1.12.5

#### Changed

- Menu links now point to the subsite URL instead of the domain-mapped site (removed the WordPress MU Domain Mapping override)
- Tested up to WordPress 7.1

### 1.12.4

#### Fixed

- Fixed compatibility with WordPress MU Domain Mapping plugin — site URLs and name fallbacks now use the mapped domain instead of the original subdomain, restoring behaviour that regressed in 1.11.0

### 1.12.3

#### Fixed

- Removed last indirect `switch_to_blog()` path — siteurl fallback now derives URL from `$site->domain` + `$site->path` instead of accessing `$site->siteurl` (which triggers `WP_Site::get_details()`)

### 1.12.2

#### Changed

- Replaced row-level freshness checks with a revision-based snapshot protocol for IndexedDB cache hydration
- Added a dedicated JS catalog boundary so startup no longer coordinates cache invalidation and REST refill directly

#### Fixed

- REST responses now echo the cache revision so hydration can detect cross-runtime mismatches during batched loads

#### Added

- Added boundary-focused tests covering cache reuse, stale refresh, hydration failures, and revision mismatches

### 1.12.1

#### Fixed

- Fixed menu sometimes not loading after a REST API error — `populateDB` now re-throws so the "Loading.." indicator stays visible and the next page load retries automatically
- Fixed nonce middleware being stacked on every REST batch request, causing slowdowns on large networks
- Fixed `loadSites` running forever when the API returns an empty data array — now terminates correctly
- Fixed `loadSites` infinite recursion when `loadincrements` is falsy/0 — defaults to 100
- Fixed `refreshAdminbar()` duplicating event listeners on repeated calls, causing erratic hover/toggle behaviour
- Converted recursive `loadSites` to an iterative loop to prevent stack overflow on large networks
- Removed unused `elements.timestamp` reference in init


#### Added

- Added `rest.test.js` covering nonce idempotency, empty-data termination, maxSites limit, error propagation, and loadincrements fallback
- Added refresh idempotency test to `refresh.test.js`

### 1.12.0

#### Added

- Menu colors now follow the user's Administration Color Scheme instead of being hardcoded to the default "Fresh" palette
- Hover/focus on menu items uses the scheme's highlight background (via `--wp-admin-theme-color`), matching the admin sidebar behavior

### 1.11.1

#### Fixed

- Fixed search box styling inconsistency between admin and front-end pages
- Fixed `action_enqueue_scripts` parameter type error on front-end (wp_enqueue_scripts passes no arguments)

#### Updated

- @wordpress/api-fetch 7.9.0 → 7.43.0
- @wordpress/i18n 5.9.0 → 6.16.0
- @wordpress/scripts 31.6.0 → 31.8.0
- dexie 4.2.0 → 4.4.2

#### Security

- Resolved all npm audit vulnerabilities (lodash, path-to-regexp, picomatch, yaml)

### 1.11.0

#### Performance

- Replaced per-site `WP_Site::get_details()` calls with a single batch UNION ALL query to fetch `blogname` and `siteurl` options for all sites at once, eliminating hidden `switch_to_blog()` / `restore_current_blog()` overhead in the REST endpoint

### 1.10.1

#### Updated

- @wordpress/scripts 30.7.0 → 31.6.0
- dexie 4.0.11 → 4.2.0

#### Security

- Resolved Dependabot alerts #102, #104, #108, #109 (minimatch ReDoS, serialize-javascript RCE, @tootallnate/once)
- Added npm overrides for transitive dependency vulnerabilities (0 audit findings)

### 1.10.0

#### Added

- Filterable per-site submenu items via new `all_sites_menu_submenu_items` PHP filter — add, remove, or reorder entries like "Edit Site" (#46)
- Numeric `blog_id` field in REST response for use in filters and custom JS
- Search by URL: the search filter now matches site URLs in addition to site names (#45)
- Updated search placeholder to "Search by name or URL" for discoverability

#### Fixed

- Sort by ID now uses numeric `blog_id` index for correct order instead of lexicographic string sort (#47)
- Admin bar item IDs now use the correct `blog-N` string instead of falling back to `0` (#46)
- Search URL indexing decoupled from submenu order via `data-url` attribute (#46)

### 1.9.0

#### Fixed

- PHP: Fixed copy-paste bug in `set_properties()` — cache expiration validation was checking the wrong variable
- PHP: Removed dead REST guard in `init()` that could never match
- PHP: Removed redundant `header('Content-type: application/json')` in REST callback
- JS: Fixed `toggleClass` ReferenceError in refresh.js — Tab key navigation into submenus was broken
- JS: Fixed IntersectionObserver race condition that could duplicate menu HTML
- JS: Added partial-load recovery — failed REST fetches now clear IndexedDB so next page load retries

#### Security

- JS: Added URL sanitisation and attribute escaping in menu template to prevent XSS from tampered IndexedDB data

#### Changed

- JS: Rewrote refresh.js — removed dead functions (`getClosest`, `hasClass`, IE polyfill), modernised to `classList` API
- Moved `cross-spawn` and `@soderlind/wp-project-version-sync` from dependencies to devDependencies
- Updated all npm packages to latest compatible versions
- Tested up to WordPress 7.0

### 1.8.4

- Update dependencies

### 1.8.3

- Housekeeping

### 1.8.2

- Abort early if the user does not have the required permissions
- Security: Added endpoint verification for REST API requests
- Bug fix: Added rest endpoint permission check
- Code improvement: Added strict types declaration
- Code improvement: Added return type declarations

### 1.8.1

- Remove duplicate code.

### 1.8.0

> REQUIRE PHP 8.0 OR HIGHER

#### Added

- New Config class to manage plugin constants
- Constructor property promotion for better code organization
- Strict type declarations throughout the codebase

#### Changed

- Increased default search threshold from 2 to 20 sites
- Refactored main class to use modern PHP 8.0+ features
- Improved error handling and null checks
- Better type safety with more specific type declarations
- Simplified plugin initialization

#### Developer Notes

- The Config class now centralizes all plugin constants
- Removed redundant property declarations in favor of constructor property promotion
- Added strict typing for better code reliability
- REST endpoints now use Config class constants

### 1.7.3

- Fixed search functionality:
  - Improved search performance with better indexing
  - Added mutation observer to handle dynamically loaded sites
  - Fixed event handling for search input
  - Added improved error handling for search elements
  - Better handling of empty search inputs

### 1.7.2

- Bump version to trigger a deploy to WordPress.org

### 1.7.1

- Force deploy to WordPress.org

### 1.7.0

- Major code refactoring and improvements:
  - Added comprehensive JSDoc documentation
  - Improved error handling throughout the codebase
  - Enhanced IndexedDB implementation with private class fields
  - Added debouncing to search functionality
  - Improved intersection observer implementations
  - Better type checking and null safety
  - Modernized class structure and module organization

### 1.6.9

- Update dependencies

### 1.6.8

- Update dependencies

### 1.6.7

- Update dependencies

### 1.6.6

- Tested with WordPress 6.4

### 1.6.5

- Tested with WordPress 6.3

### 1.6.4

- Fix bug in handling the REST API.

### 1.6.2

- Tested with WordPress 6.0

### 1.6.1

- Await for the promise `populateDB()` to resolve before continuing.

### 1.6.0

- Use `@wordpress/api-fetch` to fetch subsite data.

### 1.5.0

- Use REST instead of AJAX.

### 1.4.28

- Housekeeping

### 1.4.27

- Add missing textdomain to translations.
- Update uninstall.php

### 1.4.26

- Bundle Dexie using wp-scripts

### 1.4.25

- Housekeeping

### 1.4.24

- Use @wordpress/i18n to translate JavaScript.

### 1.4.23

- Fix typo in textdomain.

### 1.4.22

- Housekeeping

### 1.4.21

- Update translation file (.pot)

### 1.4.20

- Don't set dependencies for style.

### 1.4.19

- Import @wordpress/i18n

### 1.4.18

- Replace webpack with wp-scripts

### 1.4.17

- Use correct AJAX URL

### 1.4.16

- Upgrade Dexie.js to v 3.2.0

### 1.4.15

- Only load the plugin code if the admin bar is available.

### 1.4.14

- Force refresh using a site transient.

### 1.4.13

- Don't list sites that are tagged as archived, deleted, mature or spam.

### 1.4.12

- Update plugin banner

### 1.4.11

- Add plugin banner

### 1.4.10

- Housekeeping

### 1.4.9

- Deploy to https://wordpress.org/plugins/super-admin-all-sites-menu/

### 1.4.8

- Remove external dependencies.

### 1.4.7

- Remove `type=module` from script tag. Not needed anymore since the script and modules are packed.

### 1.4.6

- Pack JavaScript using webpack.

### 1.4.5

- Only run if multisite.
- Improved Dexie versioning.

### 1.4.4

- Pass only one parameter to `plugin_update_local_storage()`
- Close db connection when getting version number.

### 1.4.3

- IndexedDB maintenance, i.e. remove old databases.

### 1.4.2

- Dexie schema change, bump Dexie version number.

### 1.4.1

- Make sure the local storage (IndexedDB) is in sync with server changes.

### 1.4.0

- Refactored JavaScript again, I'm using this plugin to experiment with and to learn JavaScript better.

### 1.3.8

- Refactor and rename db module.

### 1.3.7

- Don't display search field if there's less than 20 subsites. The threshold is adjustable using the `all_sites_menu_search_threshold` filter

### 1.3.6

- Fix load increments bug.

### 1.3.5

- Housekeeping.

### 1.3.4

- Add filters to defaults.

### 1.3.3

- Update IndexedDB when you change a blog name.

### 1.3.2

- Only change `text/javscript`to `module` when tag has `src` attribute

### 1.3.0

- Refactor
  - Split JavaScript into modules
  - If empty, populate IndexedDB with sites menu data.

### 1.2.4

- Adjust the sites menu wrapper height

### 1.2.3

- Remove `window.hoverintent`, it's slow when you have a lot of sites, use `addEventListener` in capturing mode instead.

### 1.2.2

- Housekeeping.

### 1.2.1

- Update IndexedDB when Restricted Site Access is (de)activated.

### 1.2.0

- Store subsite menu data in IndexedDB (local storage).
  - IndexedDB is updated when a site is added / deleted.
- Add search.

### 1.1.2

- Fix translations.

### 1.1.1

- Housekeeping.

### 1.1.0

- Lazy load the subsite menu, using IntersectionObserver and AJAX, loading only 80 subsites at a time.
- Make subsites menu scrollable.

### 1.0.x

- Initial release.
