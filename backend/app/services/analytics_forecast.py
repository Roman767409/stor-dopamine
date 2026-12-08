"""Daily sales forecast in plain Python: a straight-line trend plus weekday seasonality.

Method (FORECAST_METHOD = LINEAR_TREND_WEEKDAY_SEASONALITY):

1. Fit a straight line y = a + b*t to the daily history (ordinary least squares).
2. Weekday coefficients: for every weekday, the average real value divided by the
   average value of the line on those days (1.2 = "this weekday sells 20 % above
   the trend"). The seven coefficients are scaled so that their mean is 1.
3. Divide the history by the coefficients (remove the weekday pattern) and fit the
   line again, so the weekend peaks do not bend the trend.
4. Forecast for a future day = line value * coefficient of its weekday, never below 0.
5. Likely range = forecast +- FORECAST_BAND_SIGMA standard deviations of the
   residuals (real history minus the fitted model), the lower edge clipped at 0.

No numpy: the series are at most a few dozen points long.
"""

import math
from dataclasses import dataclass

WEEKDAYS = 7


# Least-squares line through (xs, ys): returns (intercept, slope)
def least_squares(xs: list[float], ys: list[float]) -> tuple[float, float]:
    n = len(xs)
    if n == 0:
        return 0.0, 0.0
    mean_x = sum(xs) / n
    mean_y = sum(ys) / n
    sxx = sum((x - mean_x) ** 2 for x in xs)
    if sxx == 0:
        return mean_y, 0.0
    sxy = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, ys))
    slope = sxy / sxx
    return mean_y - slope * mean_x, slope


@dataclass(frozen=True)
class ForecastModel:
    intercept: float
    slope: float
    # Index = weekday (Monday = 0), like date.weekday()
    weekday_coefficients: tuple[float, ...]
    residual_std: float
    # Number of history points; t of the first future day
    history_length: int

    # Model value for day t (0 = first history day) falling on `weekday`
    def value(self, t: int, weekday: int) -> float:
        trend = max(self.intercept + self.slope * t, 0.0)
        return trend * self.weekday_coefficients[weekday]


# Weekday coefficients: average real value / average trend value per weekday,
# scaled to a mean of 1. A weekday without data (or without a positive trend) gets 1.
def _weekday_coefficients(
    values: list[float], weekdays: list[int], intercept: float, slope: float
) -> tuple[float, ...]:
    actual = [0.0] * WEEKDAYS
    trend = [0.0] * WEEKDAYS
    for t, (value, weekday) in enumerate(zip(values, weekdays)):
        actual[weekday] += value
        trend[weekday] += intercept + slope * t
    coefficients = [
        actual[w] / trend[w] if trend[w] > 0 else 1.0 for w in range(WEEKDAYS)
    ]
    mean = sum(coefficients) / WEEKDAYS
    if mean <= 0:
        return (1.0,) * WEEKDAYS
    return tuple(c / mean for c in coefficients)


# Fits the model to a daily history; weekdays[i] is the weekday of values[i]
def fit(values: list[float], weekdays: list[int]) -> ForecastModel:
    n = len(values)
    ts = list(range(n))
    intercept, slope = least_squares(ts, values)
    coefficients = _weekday_coefficients(values, weekdays, intercept, slope)

    # Refit the line on the history without the weekday pattern. Days of a weekday
    # with coefficient 0 (never any sales) carry no information about the trend.
    points = [
        (t, value / coefficients[weekday])
        for t, value, weekday in zip(ts, values, weekdays)
        if coefficients[weekday] > 0
    ]
    if points:
        intercept, slope = least_squares([p[0] for p in points], [p[1] for p in points])

    model = ForecastModel(intercept, slope, coefficients, 0.0, n)
    residuals = [
        value - model.value(t, weekday)
        for t, value, weekday in zip(ts, values, weekdays)
    ]
    # n - 2: two parameters (intercept, slope) were estimated from the data
    dof = max(n - 2, 1)
    std = math.sqrt(sum(r * r for r in residuals) / dof) if n else 0.0
    return ForecastModel(intercept, slope, coefficients, std, n)


# Forecast for the next len(weekdays) days: (value, low, high) per day
def predict(
    model: ForecastModel, weekdays: list[int], band_sigma: float
) -> list[tuple[float, float, float]]:
    result = []
    for step, weekday in enumerate(weekdays):
        value = model.value(model.history_length + step, weekday)
        band = band_sigma * model.residual_std
        result.append((value, max(value - band, 0.0), value + band))
    return result
