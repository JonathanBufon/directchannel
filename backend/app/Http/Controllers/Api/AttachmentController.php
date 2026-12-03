<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Actions\Files\DeleteAttachmentAction;
use App\Actions\Files\DownloadAttachmentAction;
use App\Actions\Files\UpdateAttachmentAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Messages\MessageMutationRequest;
use App\Http\Requests\Messages\UpdateEncryptedContentRequest;
use App\Http\Resources\AttachmentResource;
use App\Http\Resources\Messages\MessageResource;
use App\Models\Attachment;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class AttachmentController extends Controller
{
    public function show(Attachment $attachment): AttachmentResource
    {
        Gate::authorize('view', $attachment);

        return new AttachmentResource($attachment);
    }

    public function download(Attachment $attachment, DownloadAttachmentAction $action): StreamedResponse
    {
        Gate::authorize('view', $attachment);

        return $action->execute($attachment);
    }

    public function update(UpdateEncryptedContentRequest $request, Attachment $attachment, UpdateAttachmentAction $action): MessageResource
    {
        return new MessageResource($action->execute($attachment, $request->user(), $request->validated('encrypted_body'), (int) $request->validated('expected_revision')));
    }

    public function destroy(MessageMutationRequest $request, Attachment $attachment, DeleteAttachmentAction $action): MessageResource
    {
        return new MessageResource($action->execute($attachment, $request->user(), (int) $request->validated('expected_revision')));
    }
}
