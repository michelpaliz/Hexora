// feature_providers.dart (or a new file)
import 'package:hexora/services/auth/auth_provider.dart';
import 'package:hexora/presentation/utils/errors/group_membership_error_mapper.dart';
import 'package:hexora/presentation/viewmodels/groups/group_view_model.dart';
import 'package:hexora/presentation/viewmodels/groups/ui_messenger.dart';
import 'package:hexora/presentation/viewmodels/groups/use_cases/create_group_usecase.dart';
import 'package:hexora/presentation/viewmodels/groups/use_cases/invite_members_usecase.dart';
import 'package:hexora/presentation/viewmodels/groups/use_cases/search_users_usecase.dart';
import 'package:hexora/presentation/viewmodels/groups/use_cases/update_group_usecase.dart';
import 'package:hexora/presentation/viewmodels/groups/use_cases/upload_group_photo_usecase.dart';
import 'package:hexora/presentation/screens/workspace/sections/members/presentation/controller/contract_for_controller/interface/i_group_editor_port.dart';
import 'package:hexora/presentation/screens/workspace/sections/members/presentation/controller/contract_for_controller/service/vm_group_editor_port.dart';
import 'package:provider/provider.dart';
import 'package:provider/single_child_widget.dart';

// your UI messenger (can be a no-op for now)
class NoopUiMessenger implements UiMessenger {
  @override
  Future<void> showError(String m) async {}
  @override
  Future<void> showGroupCreationError(Object error) async {}
  @override
  void showSnack(String m) {}

  @override
  void pop() {}

  @override
  Future<void> showPremiumRequired(GroupMembershipErrorContext errorContext) {
    // TODO: implement showPremiumRequired
    throw UnimplementedError();
  }

  @override
  Future<void> showManagedGroupLimit(
      GroupMembershipErrorContext errorContext) async {}

  @override
  Future<void> showOwnedBusinessLimit(int limit) async {}
}

final List<SingleChildWidget> editorProviders = [
  // Provide the VM (needs auth + use cases).
  ChangeNotifierProvider<GroupEditorViewModel>(
    create: (ctx) => GroupEditorViewModel(
      currentUser: ctx.read<AuthProvider>().currentUser!,
      ui: NoopUiMessenger(), // you can override with a context-aware messenger at screen level
      createGroup: ctx.read<CreateGroupUseCase>(),
      inviteMembers: ctx.read<InviteMembersUseCase>(),
      uploadPhoto: ctx.read<UploadGroupPhotoUseCase>(),
      searchUsersUseCase: ctx.read<SearchUsersUseCase>(),
      updateGroup: ctx.read<UpdateGroupUseCase>(),
    ),
  ),

  // Build the Port from the VM (important: ProxyProvider so the order is guaranteed)
  ProxyProvider<GroupEditorViewModel, IGroupEditorPort>(
    update: (_, vm, __) => VmGroupEditorPort(vm),
  ),
];
