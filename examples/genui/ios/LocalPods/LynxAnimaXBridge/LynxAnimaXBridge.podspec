# <animax-view> for this host. AnimaX (Lynx's Lottie player) is on CocoaPods, but the
# bridge that registers it with Lynx is XElement's AnimaX subspec, which no stable
# XElement has (3.9.0 and 4.0.x don't; only 4.2+ nightlies), and AnimaX
# itself needs Lynx 4.0+. These are that subspec's
# sources, copied unchanged from lynx-family/lynx at
# the 4.1.0 release tag, b7eb5a809c0526bcfdca8c629848e01475f70ad9 (platform/darwin/ios/lynx_xelement/animax,
# Apache 2.0, headers kept), except that their <XElement/…> imports name the files
# directly. Drop this pod for XElement's own subspec once the host is on a release
# that ships it.
Pod::Spec.new do |s|
  s.name = 'LynxAnimaXBridge'
  s.version = '0.1.0'
  s.summary = "XElement's AnimaX bridge (<animax-view>) for Lynx 4.0"
  s.homepage = 'https://github.com/lynx-family/lynx'
  s.license = { :type => 'Apache 2.0' }
  s.author = 'The Lynx Authors'
  s.source = { :git => 'https://github.com/lynx-family/lynx.git', :tag => '4.1.0' }
  s.ios.deployment_target = '15.0'

  s.source_files = 'animax/**/*.{h,mm}'
  s.public_header_files = 'animax/LynxUIAnimaX.h'
  # As XElement builds them.
  s.compiler_flags = '-fno-rtti'
  s.pod_target_xcconfig = {
    'CLANG_CXX_LANGUAGE_STANDARD' => 'gnu++17',
    'GCC_PREPROCESSOR_DEFINITIONS' => 'NDEBUG=1',
    'OTHER_CPLUSPLUSFLAGS' => '-fno-c++-static-destructors',
    'HEADER_SEARCH_PATHS' => '"${PODS_ROOT}/AnimaX/AnimaX/Core" "${PODS_ROOT}/AnimaX/AnimaX" ' \
                             '"${PODS_ROOT}/AnimaX/Core" "${PODS_ROOT}/AnimaX" ' \
                             '"${PODS_ROOT}/LynxBase/lynx" "${PODS_ROOT}/LynxBase" "${PODS_TARGET_SRCROOT}/animax/**"',
  }

  s.dependency 'Lynx', '>= 4.0.3'
  s.dependency 'AnimaX/Framework', '1.1.0'
  s.dependency 'AnimaX/Textra', '1.1.0'
  s.dependency 'AnimaX/RenderBackend/Skity', '1.1.0'
end
