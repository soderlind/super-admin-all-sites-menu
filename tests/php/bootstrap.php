<?php
/**
 * PHPUnit bootstrap: loads Brain Monkey and the plugin without WordPress.
 *
 * @package Soderlind\Multisite\Tests
 */

declare(strict_types=1);

require_once dirname( __DIR__, 2 ) . '/vendor/autoload.php';

define( 'ABSPATH', __DIR__ . '/' );
define( 'DAY_IN_SECONDS', 86400 );

// Minimal stand-in for core's WP_Error; only what the plugin uses.
if ( ! class_exists( 'WP_Error' ) ) {
	class WP_Error {
		public function __construct(
			public string $code = '',
			public string $message = '',
			public mixed $data = ''
		) {}

		public function get_error_code(): string {
			return $this->code;
		}

		public function get_error_data(): mixed {
			return $this->data;
		}
	}
}

// Captures file-scope registrations made while the plugin file is loaded.
$GLOBALS['__test_deactivation_hooks'] = [];
if ( ! function_exists( 'register_deactivation_hook' ) ) {
	function register_deactivation_hook( string $file, callable $callback ): void {
		$GLOBALS['__test_deactivation_hooks'][] = [ $file, $callback ];
	}
}

// Brain Monkey defines add_action() & co. on setUp; load the plugin inside one cycle.
\Brain\Monkey\setUp();
require_once dirname( __DIR__, 2 ) . '/super-admin-all-sites-menu.php';
\Brain\Monkey\tearDown();
