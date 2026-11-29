<?php
/**
 * Tests for REST responses and catalog invalidation hooks.
 *
 * @package Soderlind\Multisite\Tests
 */

declare(strict_types=1);

namespace Soderlind\Multisite\Tests;

use Brain\Monkey\Functions;
use Mockery;
use Soderlind\Multisite\CatalogRevision;
use Soderlind\Multisite\SuperAdminAllSitesMenu;

final class SuperAdminAllSitesMenuTest extends TestCase {

	protected function tearDown(): void {
		unset( $GLOBALS['wpdb'] );
		parent::tearDown();
	}

	private function request( array $params = [] ): \WP_REST_Request {
		$request = Mockery::mock( 'WP_REST_Request' );
		$request->allows( 'get_params' )->andReturn( $params );
		return $request;
	}

	public function test_get_sites_returns_conflict_without_minting_when_revision_is_missing(): void {
		Functions\when( 'get_site_transient' )->justReturn( false );
		Functions\expect( 'set_site_transient' )->never();
		Functions\expect( 'get_sites' )->never();

		$result = ( new SuperAdminAllSitesMenu() )->get_sites( $this->request() );

		$this->assertInstanceOf( \WP_Error::class, $result );
		$this->assertSame( 'all_sites_menu_revision_expired', $result->get_error_code() );
		$this->assertSame( [ 'status' => 409 ], $result->get_error_data() );
	}

	public function test_get_sites_signals_done_when_no_sites_remain(): void {
		Functions\when( 'get_site_transient' )->justReturn( 'r-1' );
		Functions\when( 'wp_unslash' )->returnArg();
		Functions\expect( 'get_sites' )->once()->andReturn( [] );

		$result = ( new SuperAdminAllSitesMenu() )->get_sites( $this->request( [ 'offset' => '200' ] ) );

		$this->assertSame(
			[
				'response' => 'done',
				'data'     => [],
				'revision' => 'r-1',
			],
			$result
		);
	}

	public function test_get_sites_returns_menu_items_with_revision(): void {
		Functions\when( 'get_site_transient' )->justReturn( 'r-1' );
		Functions\expect( 'get_sites' )->once()->andReturn(
			[ (object) [ 'blog_id' => '2', 'path' => '/two/', 'domain' => 'example.com', 'public' => '1' ] ]
		);

		$wpdb = Mockery::mock();
		$wpdb->allows( 'get_blog_prefix' )->with( 2 )->andReturn( 'wp_2_' );
		$wpdb->allows( 'prepare' )->andReturn( 'SQL' );
		$wpdb->allows( 'get_results' )->with( 'SQL' )->andReturn(
			[
				(object) [ 'blog_id' => '2', 'option_name' => 'blogname', 'option_value' => 'Two' ],
				(object) [ 'blog_id' => '2', 'option_name' => 'siteurl', 'option_value' => 'https://example.com/two' ],
			]
		);
		$GLOBALS['wpdb'] = $wpdb;

		$result = ( new SuperAdminAllSitesMenu() )->get_sites( $this->request() );

		$this->assertSame( 'success', $result['response'] );
		$this->assertSame( 'r-1', $result['revision'] );
		$this->assertCount( 1, $result['data'] );
		$this->assertSame( 'blog-2', $result['data'][0]['id'] );
		$this->assertSame( 'TWO', $result['data'][0]['name'] );
		$this->assertSame( 'https://example.com/two/wp-admin', $result['data'][0]['admin'] );
		$this->assertCount( 8, $result['data'][0]['submenu'] );
	}

	public function test_blogname_change_invalidates_only_when_value_changes(): void {
		Functions\expect( 'delete_site_transient' )->once()->with( CatalogRevision::TRANSIENT );

		$plugin = new SuperAdminAllSitesMenu();
		$plugin->action_update_option_blogname( 'Same', 'Same', 'blogname' );
		$plugin->action_update_option_blogname( 'Old', 'New', 'blogname' );
	}

	public function test_only_trigger_plugins_invalidate_the_catalog(): void {
		Functions\expect( 'delete_site_transient' )->once()->with( CatalogRevision::TRANSIENT );

		$plugin = new SuperAdminAllSitesMenu( plugins: [ 'trigger/trigger.php' ] );
		$plugin->plugin_update_local_storage( 'other/other.php' );
		$plugin->plugin_update_local_storage( 'trigger/trigger.php' );
	}

	public function test_site_count_is_computed_once_per_request(): void {
		Functions\expect( 'get_current_network_id' )->once()->andReturn( 1 );
		Functions\expect( 'get_sites' )
			->once()
			->with( [ 'network_id' => 1, 'count' => true ] )
			->andReturn( 25 );
		Functions\when( 'admin_url' )->justReturn( 'https://example.com/wp-admin/my-sites.php' );
		Functions\when( 'network_admin_url' )->justReturn( 'https://example.com/wp-admin/network/' );

		$search_added = 0;
		$admin_bar    = Mockery::mock( 'WP_Admin_Bar' );
		$admin_bar->allows( 'add_group' );
		$admin_bar->allows( 'add_menu' )->andReturnUsing(
			function ( array $node ) use ( &$search_added ): void {
				if ( 'all-sites-search' === $node['id'] ) {
					++$search_added;
				}
			}
		);

		$plugin = new SuperAdminAllSitesMenu( search_threshold: 20 );
		$plugin->super_admin_all_sites_menu( $admin_bar );
		$plugin->super_admin_all_sites_menu( $admin_bar );

		$this->assertSame( 2, $search_added );
	}

	public function test_deactivation_hook_is_registered_at_file_scope(): void {
		$this->assertContains(
			[ CatalogRevision::class, 'purge' ],
			array_column( $GLOBALS['__test_deactivation_hooks'], 1 )
		);
	}
}
