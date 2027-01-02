<?php

/**
 * The made-up venue and people in the Open Play tutorial videos.
 *
 *   GUIDE_PASSWORD=… php demo-data.php <backend folder> <tokens.json to write>
 *
 * Point DB_DATABASE at a new, migrated SQLite file with "open-play-demo" in its name.
 * Any other database is refused, so this can't touch real data.
 */

use App\Models\Court;
use App\Models\CourtOperatingHour;
use App\Models\PlayerProfile;
use App\Models\Role;
use App\Models\Tenant;
use App\Models\TenantPaymentMethod;
use App\Models\TenantUser;
use App\Models\User;
use App\Models\VenueProfile;
use Database\Seeders\LegalDocumentsSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Contracts\Console\Kernel;

[, $backend, $tokensFile] = $argv;
$password = getenv('GUIDE_PASSWORD') ?: exit("Set GUIDE_PASSWORD first.\n");

require $backend.'/vendor/autoload.php';
$app = require $backend.'/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

if (config('database.default') !== 'sqlite' || ! str_contains((string) config('database.connections.sqlite.database'), 'open-play-demo')) {
    exit("This isn't the demo database. Nothing was changed.\n");
}

(new RolesAndPermissionsSeeder)->run();
(new LegalDocumentsSeeder)->run();

$person = function (string $name, string $login, string $gender, string $level = 'intermediate') use ($password): User {
    $user = User::factory()->create([
        'name' => $name,
        'email' => "{$login}@example.test",
        'password' => bcrypt($password),
        'account_status' => 'active',
        'gender' => $gender,
        'email_verified_at' => now(),
    ]);
    PlayerProfile::query()->updateOrCreate(['user_id' => $user->id], [
        'display_name' => $name,
        'onboarded_at' => now(),
        'visibility' => 'public',
        'skill_level' => $level,
    ]);

    return $user;
};

$venue = Tenant::factory()->create(['name' => 'Riverside Courts', 'slug' => 'riverside', 'status' => 'active']);
VenueProfile::query()->updateOrCreate(['tenant_id' => $venue->id], [
    'status' => 'active',
    'timezone' => 'Asia/Manila',
    'city' => 'Pasig',
    'settings' => ['allow_player_open_play' => true],
]);
TenantPaymentMethod::query()->create(['tenant_id' => $venue->id, 'name' => 'Cash', 'type' => 'cash', 'is_active' => true, 'sort_order' => 1]);

foreach (range(1, 4) as $number) {
    $court = Court::factory()->create(['name' => "Court {$number}", 'tenant_id' => $venue->id, 'is_active' => true, 'hourly_rate' => 500]);
    foreach (range(0, 6) as $day) {
        CourtOperatingHour::query()->updateOrCreate(
            ['court_id' => $court->id, 'day_of_week' => $day],
            ['open_time' => '00:00:00', 'close_time' => '23:59:00', 'is_closed' => false],
        );
    }
}

$people = [];
$team = [
    ['Olivia Ramos', 'owner', 'female', 'owner', null],
    ['Fred Santos', 'desk', 'male', 'staff', 'frontdesk'],
    ['Mia Lopez', 'manager', 'female', 'staff', 'manager'],
    ['Sam Rivera', 'scorer', 'male', 'staff', 'scorer'],
];
foreach ($team as [$name, $login, $gender, $role, $staffRole]) {
    $people[$login] = $person($name, $login, $gender);
    TenantUser::query()->create([
        'tenant_id' => $venue->id,
        'user_id' => $people[$login]->id,
        'role_id' => Role::query()->where('name', $role)->firstOrFail()->id,
        'staff_role' => $staffRole,
        'status' => 'active',
    ]);
}

$people['ana'] = $person('Ana Cruz', 'ana', 'female');
$people['ana']->forceFill(['organizer_status' => 'approved'])->save();

$players = [
    'Ben Reyes' => 'male', 'Carla Gomez' => 'female', 'Diego Tan' => 'male', 'Ella Navarro' => 'female',
    'Felix Ong' => 'male', 'Grace Lim' => 'female', 'Hugo Castro' => 'male', 'Ivy Flores' => 'female',
    'Jake Mendoza' => 'male', 'Kim Torres' => 'female', 'Leo Garcia' => 'male', 'Nina Perez' => 'female',
];
$number = 0;
foreach ($players as $name => $gender) {
    $login = 'p'.(++$number);
    $people[$login] = $person($name, $login, $gender, $number <= 6 ? 'intermediate' : 'advanced');
}

file_put_contents($tokensFile, json_encode(array_map(
    fn (User $user): array => ['id' => $user->id, 'token' => $user->createToken('videos')->plainTextToken],
    $people,
)));
echo "The demo data is ready.\n";
