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
    [RegularExpression("^(Rectangle|L|U)$")]
    public string Shape { get; set; } = "Rectangle";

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

    [Range(0, 255)]
    public int ExposedEdgeMask { get; set; }

    [Range(0, 255)]
    public int RoundedCornerMask { get; set; }

    [Range(0.25, 24)]
    public double? CornerRadiusInches { get; set; }

    [Required]
    [RegularExpression("^(None|Drop-in|Undermount)$")]
    public string SinkType { get; set; } = "None";

    [Range(0.01, 12000)]
    public double? SinkWidthInches { get; set; }

    [Range(0.01, 12000)]
    public double? SinkDepthInches { get; set; }

    [Range(0.01, 12000)]
    public double? SinkOffsetInches { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (LengthInches.HasValue != DepthInches.HasValue)
            yield return new ValidationResult("Provide both length and depth, or leave both unset for a legacy job.", [nameof(LengthInches), nameof(DepthInches)]);
        if (string.IsNullOrWhiteSpace(CustomerName))
            yield return new ValidationResult("Customer name must not be blank.", [nameof(CustomerName)]);
        if (SinkType == "None" && (SinkWidthInches.HasValue || SinkDepthInches.HasValue || SinkOffsetInches.HasValue))
            yield return new ValidationResult("Clear sink dimensions when no cutout is selected.", [nameof(SinkType)]);
        if (SinkType is "Drop-in" or "Undermount")
        {
            if (!LengthInches.HasValue || !DepthInches.HasValue || !SinkWidthInches.HasValue || !SinkDepthInches.HasValue || !SinkOffsetInches.HasValue)
                yield return new ValidationResult("Provide countertop measurements, cutout width/depth, and left offset.", [nameof(SinkType)]);
            else if (SinkOffsetInches < 1 || SinkOffsetInches + SinkWidthInches > LengthInches - 1 || SinkDepthInches > DepthInches - 2)
                yield return new ValidationResult("Keep at least 1 inch around the sink cutout in the top run.", [nameof(SinkOffsetInches)]);
        }
        int edgeCount = Shape == "U" ? 8 : Shape == "L" ? 6 : 4;
        if (ExposedEdgeMask >= (1 << edgeCount))
            yield return new ValidationResult("Selected edges do not belong to this shape.", [nameof(ExposedEdgeMask)]);
        if (!LengthInches.HasValue && ExposedEdgeMask != 0)
            yield return new ValidationResult("Provide measurements before selecting exposed edges.", [nameof(ExposedEdgeMask)]);
        // Vertex order matches the frontend polygon. Concave inside vertices are ineligible.
        int outsideCornerMask = Shape == "U" ? 207 : Shape == "L" ? 55 : 15;
        if ((RoundedCornerMask & ~outsideCornerMask) != 0)
            yield return new ValidationResult("Only outside corners belonging to this shape can be upgraded.", [nameof(RoundedCornerMask)]);
        if (!LengthInches.HasValue && RoundedCornerMask != 0)
            yield return new ValidationResult("Provide measurements before selecting corners.", [nameof(RoundedCornerMask)]);
        if (Shape == "Rectangle" && (LeftReturnInches.HasValue || RightReturnInches.HasValue || LeftLegWidthInches.HasValue || RightLegWidthInches.HasValue))
            yield return new ValidationResult("Rectangle jobs must not have returns or leg widths.", [nameof(Shape)]);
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
}
