namespace FlowForge.Core.Exceptions;

public class PublicProjectJoinAllowedException : UnauthorizedAccessException
{
    public PublicProjectJoinAllowedException()
        : base("Join_Allowed")
    {
    }
}
