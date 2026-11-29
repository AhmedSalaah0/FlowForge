using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.Json.Serialization;
using System.Threading.Tasks;

namespace FlowForge.Core.Enums
{
    [JsonConverter(typeof(JsonStringEnumConverter))]
    public enum ProjectTaskStatus
    {
        In_Progress,
        Pending,
        Completed,
    }
}
