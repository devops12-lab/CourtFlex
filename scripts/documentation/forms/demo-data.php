<?php

/**
 * The made-up venue, club and people in the videos about forms. It adds to the Open Play demo
 * data, so run it the same way, on a new, migrated SQLite file with "open-play-demo" in its path:
 *
 *   GUIDE_PASSWORD=… php demo-data.php <backend folder> <tokens.json to write>
 */

use App\Models\Club;
use App\Models\ClubMember;
use App\Models\Court;
use App\Models\Facility;
use App\Models\Role;
use App\Models\SubscriptionPlan;
use App\Models\Tenant;
use App\Models\TenantPaymentMethod;
use App\Models\TenantSubscription;
use App\Models\TenantUser;
use App\Models\VenueProfile;
use Illuminate\Support\Facades\DB;

// Refuses any database that isn't the demo one, and makes $venue, $people and $person.
require __DIR__.'/../open-play/demo-data.php';

$plans = [];
foreach ([['Starter', 999, 9990, 4, 5], ['Professional', 2499, 24990, 12, 15]] as $order => [$name, $price, $yearly, $courts, $staff]) {
    $plans[] = SubscriptionPlan::query()->forceCreate([
        'name' => $name,
        'slug' => strtolower($name),
        'description' => "For venues with up to {$courts} courts.",
        'price' => $price,
        'yearly_price' => $yearly,
        'billing_interval' => 'monthly',
        'max_courts' => $courts,
        'max_staff' => $staff,
        'features' => ['Online booking', 'Open play'],
        'is_active' => true,
        'sort_order' => $order,
    ]);
}
TenantSubscription::query()->forceCreate([
    'tenant_id' => $venue->id,
    'subscription_plan_id' => $plans[1]->id,
    'status' => 'active',
    'starts_at' => now()->subMonth(),
]);
$venue->forceFill([
    'business_email' => 'hello@example.test',
    'business_phone' => '+63 917 000 0001',
    'address' => '8 Riverside Drive, Pasig',
])->save();
TenantPaymentMethod::query()->create([
    'tenant_id' => $venue->id,
    'name' => 'GCash, front desk',
    'type' => 'gcash',
    'account_name' => 'Riverside Courts',
    'account_number' => '0917 000 0001',
    'instructions' => 'Put your booking code in the message.',
    'is_active' => true,
    'sort_order' => 2,
]);
VenueProfile::query()->where('tenant_id', $venue->id)->update([
    'address' => '8 Riverside Drive',
    'province' => 'Metro Manila',
    'latitude' => 14.5764,
    'longitude' => 121.0851,
]);
$facility = Facility::query()->create([
    'tenant_id' => $venue->id,
    'name' => 'Riverside Courts',
    'slug' => 'riverside-courts',
    'address' => '8 Riverside Drive',
    'city' => 'Pasig',
    'is_active' => true,
]);
Court::query()->where('tenant_id', $venue->id)->update(['facility_id' => $facility->id, 'court_type' => 'indoor', 'surface_type' => 'acrylic']);

$club = Club::query()->forceCreate([
    'tenant_id' => $venue->id,
    'creator_id' => $people['ana']->id,
    'name' => 'Riverside Regulars',
    'slug' => 'riverside-regulars',
    'tagline' => 'Friendly doubles every weeknight in Pasig',
    'description' => 'We play four nights a week and welcome every level.',
    'privacy' => 'public',
    'city' => 'Pasig',
    'province' => 'Metro Manila',
    'status' => 'active',
    'home_venue_id' => $venue->id,
    'rules' => 'Be on time, and share the courts.',
    'waiver' => 'I play at my own risk and follow the club rules.',
    'contact_email' => 'club@example.test',
    'join_policy' => 'approval',
    'cancellation_hours' => 12,
    'payment_options' => ['in_person' => true],
]);
DB::table('club_membership_plans')->insert([
    'club_id' => $club->id,
    'name' => 'Monthly regular',
    'description' => 'Every weeknight session, for less.',
    'price' => 500,
    'currency' => 'PHP',
    'duration_days' => 30,
    'session_discount_percent' => 10,
    'perks' => json_encode(['Priority sign-up', '10% off sessions']),
    'recommended' => true,
    'is_active' => true,
    'created_at' => now(),
    'updated_at' => now(),
]);
foreach (['ana' => 'owner', 'p1' => 'member', 'p2' => 'member', 'p3' => 'member'] as $who => $role) {
    ClubMember::query()->forceCreate([
        'club_id' => $club->id,
        'user_id' => $people[$who]->id,
        'role' => $role,
        'status' => 'active',
        'joined_at' => now()->subMonth(),
    ]);
}

$platform = Tenant::query()->create([
    'name' => 'CourtFlex Platform System',
    'slug' => 'platform-admin',
    'business_email' => 'platform@example.test',
    'status' => 'active',
]);
$people['admin'] = $person('Alex Dizon', 'admin', 'male');
TenantUser::query()->create([
    'tenant_id' => $platform->id,
    'user_id' => $people['admin']->id,
    'role_id' => Role::query()->where('name', 'admin')->firstOrFail()->id,
    'status' => 'active',
]);

file_put_contents($tokensFile, json_encode(array_map(
    fn ($user): array => ['id' => $user->id, 'token' => $user->createToken('videos')->plainTextToken],
    $people,
)));
echo "The demo data for the form videos is ready.\n";
