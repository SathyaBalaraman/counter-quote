using System.ComponentModel.DataAnnotations;

namespace CounterQuote.Api.Models;

public class Job : IValidatableObject
{
    public int Id { get; set; }

    [Required]
    public string CustomerName { get; set; } = "";

    [MaxLength(200)]
    public string ProjectLocation { get; set; } = "";

    [Required]
    [RegularExpression("^(Kitchen|Bathroom|Other)$")]
    public string InstallationArea { get; set; } = "Kitchen";

    [MaxLength(1000)]
    public string JobNotes { get; set; } = "";

    [Required, MaxLength(100)]
    public string Material { get; set; } = "";

    public DateTime? UpdatedDate { get; set; }

    [Range(typeof(decimal), "0.01", "1000000000")]
    public decimal? EstimatedPrice { get; set; }

    [Required]
    [RegularExpression("^(Budget|Mid-range|Premium)$")]
    public string Quality { get; set; } = "Budget";

    [Range(0.01, 12000)]
    public double? LengthInches { get; set; }

    [Range(0.01, 12000)]
    public double? DepthInches { get; set; }

    [Required]
    [RegularExpression("^(Rectangle|L|U|Custom)$")]
    public string Shape { get; set; } = "Rectangle";

    public string? CustomPointsJson { get; set; }

    [Range(0.01, 12000)]
    public double? LeftReturnInches { get; set; }

    [Range(0.01, 12000)]
    public double? RightReturnInches { get; set; }

    [Range(0.01, 12000)]
    public double? LeftLegWidthInches { get; set; }

    [Range(0.01, 12000)]
    public double? RightLegWidthInches { get; set; }

    [Required]
    [RegularExpression("^(Eased|Bevel|Bullnose)$")]
    public string EdgeFinish { get; set; } = "Eased";

    [Range(0, int.MaxValue)]
    public int ExposedEdgeMask { get; set; }

    [Range(0, int.MaxValue)]
    public int BacksplashMask { get; set; }

    [Range(0, int.MaxValue)]
    public int RoundedCornerMask { get; set; }

    public bool IncludeTemplate { get; set; }

    [Range(0, 100)]
    public double DiscountPercent { get; set; }

    [Range(0, 100)]
    public double GstPercent { get; set; }

    [Range(0.25, 24)]
    public double? CornerRadiusInches { get; set; }

    [Required]
    [RegularExpression("^(None|Drop-in|Undermount|Cooktop)$")]
    public string SinkType { get; set; } = "None";

    [Range(0.01, 12000)]
    public double? SinkWidthInches { get; set; }

    [Range(0.01, 12000)]
    public double? SinkDepthInches { get; set; }

    [Range(0.01, 12000)]
    public double? SinkOffsetInches { get; set; }

    [Range(0.01, 12000)]
    public double? SinkOffsetYInches { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (LengthInches.HasValue != DepthInches.HasValue)
            yield return new ValidationResult("Provide both length and depth, or leave both unset for a legacy job.", [nameof(LengthInches), nameof(DepthInches)]);
        if (string.IsNullOrWhiteSpace(CustomerName))
            yield return new ValidationResult("Customer name must not be blank.", [nameof(CustomerName)]);
        if (SinkType == "None" && (SinkWidthInches.HasValue || SinkDepthInches.HasValue || SinkOffsetInches.HasValue || SinkOffsetYInches.HasValue))
            yield return new ValidationResult("Clear sink dimensions when no cutout is selected.", [nameof(SinkType)]);
        if (SinkType is "Drop-in" or "Undermount" or "Cooktop")
        {
            if (!LengthInches.HasValue || !DepthInches.HasValue || !SinkWidthInches.HasValue || !SinkDepthInches.HasValue || !SinkOffsetInches.HasValue)
                yield return new ValidationResult("Provide countertop measurements, cutout width/depth, and left offset.", [nameof(SinkType)]);
            else
            {
                double sinkY = SinkOffsetYInches ?? (DepthInches.Value - SinkDepthInches.Value) / 2.0;
                double lw = LeftLegWidthInches ?? DepthInches.Value;
                double rw = RightLegWidthInches ?? DepthInches.Value;
                bool inBoundsX = SinkOffsetInches >= 1 && SinkOffsetInches + SinkWidthInches <= LengthInches - 1;
                bool inTop = sinkY >= 1 && sinkY + SinkDepthInches <= DepthInches - 1;
                bool inLeftLeg = Shape is "L" or "U" && LeftReturnInches.HasValue && sinkY >= 1 && SinkOffsetInches + SinkWidthInches <= lw - 1 && sinkY + SinkDepthInches <= LeftReturnInches - 1;
                bool inRightLeg = Shape == "U" && RightReturnInches.HasValue && sinkY >= 1 && SinkOffsetInches >= LengthInches - rw + 1 && sinkY + SinkDepthInches <= RightReturnInches - 1;
                if (Shape != "Custom" && (!inBoundsX || (!inTop && !inLeftLeg && !inRightLeg)))
                    yield return new ValidationResult("Keep at least 1 inch around the sink cutout inside the countertop.", [nameof(SinkOffsetInches)]);
                if (Shape == "Custom" && !string.IsNullOrWhiteSpace(CustomPointsJson))
                {
                    List<double[]>? pts = null;
                    try { pts = System.Text.Json.JsonSerializer.Deserialize<List<double[]>>(CustomPointsJson); }
                    catch { pts = null; }
                    if (pts is { Count: >= 3 } && !SinkFitsPolygon(SinkOffsetInches.Value, sinkY, SinkWidthInches.Value, SinkDepthInches.Value, pts))
                        yield return new ValidationResult("Keep the sink cutout inside the custom countertop.", [nameof(SinkOffsetInches)]);
                }
            }
        }
        int edgeCount = Shape == "U" ? 8 : Shape == "L" ? 6 : 4;
        if (Shape == "Custom")
        {
            if (string.IsNullOrWhiteSpace(CustomPointsJson))
                yield return new ValidationResult("Draw at least 3 points for a custom countertop.", [nameof(CustomPointsJson)]);
            else
            {
                List<double[]>? parsed = null;
                try { parsed = System.Text.Json.JsonSerializer.Deserialize<List<double[]>>(CustomPointsJson); }
                catch { parsed = null; }
                if (parsed is null || parsed.Count < 3 || parsed.Any(p => p.Length != 2 || !double.IsFinite(p[0]) || !double.IsFinite(p[1])))
                    yield return new ValidationResult("Custom countertop requires at least 3 valid [x, y] points.", [nameof(CustomPointsJson)]);
                else
                    edgeCount = parsed.Count;
            }
        }
        if (ExposedEdgeMask >= (1 << Math.Min(edgeCount, 30)))
            yield return new ValidationResult("Selected edges do not belong to this shape.", [nameof(ExposedEdgeMask)]);
        if (BacksplashMask >= (1 << Math.Min(edgeCount, 30)))
            yield return new ValidationResult("Selected backsplash edges do not belong to this shape.", [nameof(BacksplashMask)]);
        if (!LengthInches.HasValue && (ExposedEdgeMask != 0 || BacksplashMask != 0))
            yield return new ValidationResult("Provide measurements before selecting edges.", [nameof(ExposedEdgeMask)]);
        // Vertex order matches the frontend polygon. Concave inside vertices are ineligible.
        if (Shape != "Custom")
        {
            int outsideCornerMask = Shape == "U" ? 207 : Shape == "L" ? 55 : 15;
            if ((RoundedCornerMask & ~outsideCornerMask) != 0)
                yield return new ValidationResult("Only outside corners belonging to this shape can be upgraded.", [nameof(RoundedCornerMask)]);
        }
        else if (RoundedCornerMask >= (1 << Math.Min(edgeCount, 30)))
        {
            yield return new ValidationResult("Selected corners do not belong to this shape.", [nameof(RoundedCornerMask)]);
        }
        if (!LengthInches.HasValue && RoundedCornerMask != 0)
            yield return new ValidationResult("Provide measurements before selecting corners.", [nameof(RoundedCornerMask)]);
        if (Shape == "Rectangle" && (LeftReturnInches.HasValue || RightReturnInches.HasValue || LeftLegWidthInches.HasValue || RightLegWidthInches.HasValue))
            yield return new ValidationResult("Rectangle jobs must not have returns or leg widths.", [nameof(Shape)]);
        if (Shape == "Custom" && (LeftReturnInches.HasValue || RightReturnInches.HasValue || LeftLegWidthInches.HasValue || RightLegWidthInches.HasValue))
            yield return new ValidationResult("Custom jobs must not have L/U return fields.", [nameof(Shape)]);
        if (Shape is "L" or "U")
        {
            if (!LengthInches.HasValue || !DepthInches.HasValue || !LeftReturnInches.HasValue)
                yield return new ValidationResult("L and U jobs require width, depth, and a left return.", [nameof(LeftReturnInches)]);
            double leftLegWidth = LeftLegWidthInches ?? DepthInches ?? 0;
            double rightLegWidth = Shape == "U" ? (RightLegWidthInches ?? DepthInches ?? 0) : 0;
            if (LengthInches <= leftLegWidth + rightLegWidth)
                yield return new ValidationResult("Width must exceed the combined leg depths.", [nameof(LengthInches)]);
            if (LeftReturnInches <= DepthInches)
                yield return new ValidationResult("Left return must extend beyond the depth.", [nameof(LeftReturnInches)]);
            if (Shape == "U" && (!RightReturnInches.HasValue || RightReturnInches <= DepthInches))
                yield return new ValidationResult("U jobs require a right return longer than the depth.", [nameof(RightReturnInches)]);
            if (Shape == "L" && (RightReturnInches.HasValue || RightLegWidthInches.HasValue))
                yield return new ValidationResult("L jobs must not have a right return or right leg width.", [nameof(Shape)]);
        }
    }

    public DateTime CreatedDate { get; set; }

    private static bool SinkFitsPolygon(double ox, double oy, double w, double h, List<double[]> polygon)
    {
        double[][] samples =
        [
            [ox, oy],
            [ox + w, oy],
            [ox, oy + h],
            [ox + w, oy + h],
            [ox + w / 2, oy],
            [ox + w / 2, oy + h],
            [ox, oy + h / 2],
            [ox + w, oy + h / 2],
        ];
        return samples.All(p => PointInPolygon(p[0], p[1], polygon));
    }

    private static bool PointInPolygon(double px, double py, List<double[]> polygon)
    {
        bool inside = false;
        for (int i = 0, j = polygon.Count - 1; i < polygon.Count; j = i++)
        {
            double xi = polygon[i][0], yi = polygon[i][1];
            double xj = polygon[j][0], yj = polygon[j][1];
            bool intersect = (yi > py) != (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi;
            if (intersect) inside = !inside;
        }
        return inside;
    }
}
