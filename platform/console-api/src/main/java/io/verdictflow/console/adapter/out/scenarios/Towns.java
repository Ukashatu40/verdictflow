package io.verdictflow.console.adapter.out.scenarios;

import java.util.List;
import java.util.random.RandomGenerator;

/**
 * Where the invented payments happen: real Nigerian towns, so that the map in the console has something to show. How often a town
 * comes is ASSUMED, larger towns more often. No rule and no model looks at the town, so it cannot change a decision.
 */
final class Towns {

    private record Town(String name, int weight) {}

    private static final List<Town> ALL = List.of(
            new Town("Lagos", 26), new Town("Kano", 14), new Town("Abuja", 13), new Town("Ibadan", 9), new Town("Port Harcourt", 9),
            new Town("Kaduna", 6), new Town("Benin City", 5), new Town("Enugu", 5), new Town("Onitsha", 4), new Town("Jos", 3),
            new Town("Ilorin", 3), new Town("Maiduguri", 3), new Town("Sokoto", 2), new Town("Calabar", 2));
    private static final int WEIGHTS = ALL.stream().mapToInt(Town::weight).sum();

    private Towns() {}

    static List<String> names() {
        return ALL.stream().map(Town::name).toList();
    }

    static String any(RandomGenerator random) {
        int left = random.nextInt(WEIGHTS);
        for (Town t : ALL) {
            left -= t.weight;
            if (left < 0) {
                return t.name;
            }
        }
        throw new IllegalStateException("the weights do not add up");
    }
}
