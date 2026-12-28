package gym.steps;

import java.time.LocalDate;

/**
 * Steps to walk each day.
 *
 * @param startsOn the first day it counts for. It goes on until the next goal starts
 */
public record StepGoal(LocalDate startsOn, int steps) {
}
