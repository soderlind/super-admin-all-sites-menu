<?php
/**
 * Tests for the catalog revision lifecycle.
 *
 * @package Soderlind\Multisite\Tests
 */

declare(strict_types=1);

namespace Soderlind\Multisite\Tests;

use Brain\Monkey\Functions;
use Soderlind\Multisite\CatalogRevision;

final class CatalogRevisionTest extends TestCase {

	public function test_current_returns_existing_revision_without_minting(): void {
		Functions\when( 'get_site_transient' )->justReturn( 'existing' );
		Functions\expect( 'set_site_transient' )->never();

		$this->assertSame( 'existing', ( new CatalogRevision() )->current() );
	}

	public function test_current_mints_unique_revisions_within_the_same_second(): void {
		Functions\when( 'get_site_transient' )->justReturn( false );
		Functions\expect( 'set_site_transient' )
			->twice()
			->with( CatalogRevision::TRANSIENT, \Mockery::type( 'string' ), 60 );

		$revision = new CatalogRevision( 60 );
		$first    = $revision->current();
		$second   = $revision->current();

		$this->assertMatchesRegularExpression( '/^\d+-[0-9a-f]{8}$/', $first );
		$this->assertNotSame( $first, $second );
	}

	public function test_peek_never_mints(): void {
		Functions\when( 'get_site_transient' )->justReturn( false );
		Functions\expect( 'set_site_transient' )->never();

		$this->assertNull( ( new CatalogRevision() )->peek() );
	}

	public function test_invalidate_deletes_the_transient(): void {
		Functions\expect( 'delete_site_transient' )->once()->with( CatalogRevision::TRANSIENT );

		( new CatalogRevision() )->invalidate();
	}
}
